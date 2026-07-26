#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

function parseArgs(argv) {
  const options = {
    html: "",
    report: "",
    screenshots: "",
    browser: "",
    slideSelector: ".slide",
    stageSelector: "[data-slide-stage], .slide-stage",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === "--html") options.html = value, i += 1;
    else if (key === "--report") options.report = value, i += 1;
    else if (key === "--screenshots") options.screenshots = value, i += 1;
    else if (key === "--browser") options.browser = value, i += 1;
    else if (key === "--slide-selector") options.slideSelector = value, i += 1;
    else if (key === "--stage-selector") options.stageSelector = value, i += 1;
    else if (key === "--help" || key === "-h") options.help = true;
    else throw new Error(`Unknown argument: ${key}`);
  }

  return options;
}

function usage() {
  return [
    "Usage:",
    "  node validate-html-deck.cjs --html deck.html [--report report.json]",
    "       [--screenshots out-dir] [--browser path-to-edge-or-chrome]",
    "       [--slide-selector .slide] [--stage-selector .slide-stage]",
    "",
    "NODE_PATH must include a Playwright installation.",
  ].join("\n");
}

function requirePlaywright() {
  try {
    return require("playwright");
  } catch (error) {
    const suffix = process.env.NODE_PATH
      ? ` NODE_PATH is currently "${process.env.NODE_PATH}".`
      : " NODE_PATH is not set.";
    throw new Error(`Playwright could not be loaded.${suffix} ${error.message}`);
  }
}

function buildUrl(htmlPath, slideNumber, profile) {
  const url = pathToFileURL(htmlPath);
  url.searchParams.set("slide", String(slideNumber));
  url.searchParams.set("qa", "1");
  if (profile.full) url.searchParams.set("full", "1");
  if (profile.exportMode) url.searchParams.set("export", "1");
  return url.href;
}

async function settlePage(page, delayMs) {
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  });
  await page.waitForTimeout(delayMs);
}

function summarize(issues) {
  return issues.reduce(
    (summary, issue) => {
      summary[issue.severity] += 1;
      return summary;
    },
    { error: 0, warning: 0 }
  );
}

async function inspectSlide(page, options, profile, slideNumber) {
  return page.evaluate(
    ({ slideSelector, stageSelector, profileName, slideNumber }) => {
      const issues = [];
      const tolerance = 2;

      const add = (severity, code, detail, element = null) => {
        issues.push({
          severity,
          code,
          profile: profileName,
          slide: slideNumber,
          selector: element ? selectorPath(element) : "",
          detail,
        });
      };

      const selectorPath = (element) => {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) return "";
        if (element.id) return `#${CSS.escape(element.id)}`;
        const parts = [];
        let current = element;
        while (current && current !== document.body && parts.length < 4) {
          let part = current.tagName.toLowerCase();
          const classes = Array.from(current.classList).slice(0, 2);
          if (classes.length) part += `.${classes.map((name) => CSS.escape(name)).join(".")}`;
          const parent = current.parentElement;
          if (parent) {
            const siblings = Array.from(parent.children).filter(
              (sibling) => sibling.tagName === current.tagName
            );
            if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
          }
          parts.unshift(part);
          current = parent;
        }
        return parts.join(" > ");
      };

      const isVisible = (element) => {
        if (!element || !element.isConnected) return false;
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          Number(style.opacity) > 0.01 &&
          rect.width > 1 &&
          rect.height > 1
        );
      };

      const rect = (element) => {
        const value = element.getBoundingClientRect();
        return {
          left: value.left,
          top: value.top,
          right: value.right,
          bottom: value.bottom,
          width: value.width,
          height: value.height,
        };
      };

      const intersection = (a, b) => {
        const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        return width * height;
      };

      const outside = (inner, outer) =>
        inner.left < outer.left - tolerance ||
        inner.top < outer.top - tolerance ||
        inner.right > outer.right + tolerance ||
        inner.bottom > outer.bottom + tolerance;

      const stage = document.querySelector(stageSelector);
      if (!stage) {
        add("error", "missing-slide-stage", `No element matches "${stageSelector}".`);
      } else if (!isVisible(stage)) {
        add("error", "hidden-slide-stage", "The slide stage is not visible.", stage);
      } else {
        const stageRect = rect(stage);
        const viewportRect = {
          left: 0,
          top: 0,
          right: window.innerWidth,
          bottom: window.innerHeight,
        };
        if (outside(stageRect, viewportRect)) {
          add(
            "error",
            "stage-outside-viewport",
            `Stage ${Math.round(stageRect.width)}x${Math.round(stageRect.height)} at ` +
              `(${Math.round(stageRect.left)}, ${Math.round(stageRect.top)}) exceeds ` +
              `${window.innerWidth}x${window.innerHeight}.`,
            stage
          );
        }
      }

      const slides = Array.from(document.querySelectorAll(slideSelector));
      const visibleSlides = slides.filter(isVisible);
      if (!slides.length) {
        add("error", "missing-slides", `No elements match "${slideSelector}".`);
        return issues;
      }
      if (visibleSlides.length !== 1) {
        add(
          "error",
          "visible-slide-count",
          `Expected exactly one visible slide, found ${visibleSlides.length}.`
        );
      }

      const slide = visibleSlides[0] || slides[slideNumber - 1];
      if (!slide) {
        add("error", "missing-requested-slide", `Slide ${slideNumber} does not exist.`);
        return issues;
      }

      const slideRect = rect(slide);
      const ratio = slideRect.width / slideRect.height;
      if (Math.abs(ratio - 16 / 9) > 0.035) {
        add(
          "error",
          "invalid-slide-ratio",
          `Visible slide ratio is ${ratio.toFixed(3)}, expected 16:9.`,
          slide
        );
      }

      if (stage && outside(slideRect, rect(stage))) {
        add("error", "slide-outside-stage", "The active slide exceeds the slide stage.", slide);
      }

      const contentRegions = Array.from(
        slide.querySelectorAll(
          '[data-region="content"], [data-region="main"], [data-region="evidence"]'
        )
      ).filter(isVisible);
      const chromeRegions = Array.from(
        slide.querySelectorAll(
          '[data-region="header"], [data-region="footer"], [data-region="chrome"]'
        )
      ).filter(isVisible);

      if (!contentRegions.length) {
        add(
          "error",
          "missing-content-region",
          'Mark each slide content area with data-region="content" (or "main"/"evidence").',
          slide
        );
      }

      for (const region of contentRegions) {
        const regionRect = rect(region);
        if (outside(regionRect, slideRect)) {
          add("error", "content-outside-slide", "A content region exceeds the slide.", region);
        }
        for (const chrome of chromeRegions) {
          const chromeRect = rect(chrome);
          const area = intersection(regionRect, chromeRect);
          const smaller = Math.min(
            regionRect.width * regionRect.height,
            chromeRect.width * chromeRect.height
          );
          if (smaller > 0 && area / smaller > 0.02) {
            add(
              "error",
              "content-chrome-collision",
              `Content overlaps ${selectorPath(chrome)}.`,
              region
            );
          }
        }
      }

      const textSelector = [
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "p",
        "li",
        "td",
        "th",
        "figcaption",
        "blockquote",
        "[data-qa-text]",
      ].join(",");
      const textElements = Array.from(slide.querySelectorAll(textSelector)).filter(
        (element) =>
          isVisible(element) &&
          !element.closest(
            '.notes, aside.notes, [data-region="notes"], [aria-hidden="true"], [data-qa-ignore]'
          )
      );

      for (const element of textElements) {
        const elementRect = rect(element);
        if (outside(elementRect, slideRect)) {
          add("error", "text-outside-slide", "Visible text exceeds the slide bounds.", element);
        }

        const style = getComputedStyle(element);
        const clipsX =
          element.scrollWidth > element.clientWidth + tolerance &&
          ["hidden", "clip", "auto", "scroll"].includes(style.overflowX);
        const clipsY =
          element.scrollHeight > element.clientHeight + tolerance &&
          ["hidden", "clip", "auto", "scroll"].includes(style.overflowY);
        if (clipsX || clipsY) {
          add(
            "error",
            "text-clipped",
            `Text box clips ${clipsX ? "horizontally" : ""}${clipsX && clipsY ? " and " : ""}${
              clipsY ? "vertically" : ""
            }.`,
            element
          );
        }
      }

      for (let i = 0; i < textElements.length; i += 1) {
        const a = textElements[i];
        const aRect = rect(a);
        for (let j = i + 1; j < textElements.length; j += 1) {
          const b = textElements[j];
          if (a.contains(b) || b.contains(a)) continue;
          if (
            a.closest('[data-qa-overlap="allow"]') ||
            b.closest('[data-qa-overlap="allow"]')
          ) {
            continue;
          }
          const bRect = rect(b);
          const overlapArea = intersection(aRect, bRect);
          const smallerArea = Math.min(aRect.width * aRect.height, bRect.width * bRect.height);
          if (smallerArea > 0 && overlapArea / smallerArea > 0.1) {
            add(
              "error",
              "text-text-collision",
              `Text overlaps ${selectorPath(b)} by ${Math.round(
                (overlapArea / smallerArea) * 100
              )}% of the smaller box.`,
              a
            );
          }
        }
      }

      const controls = Array.from(
        document.querySelectorAll(
          [
            "[data-slide-control]",
            ".carousel-ui",
            ".deck-controls",
            ".slide-controls",
            ".slide-nav",
            ".nav-controls",
            'nav[aria-label*="Slide"]',
            'nav[aria-label*="slide"]',
          ].join(",")
        )
      ).filter(isVisible);
      const protectedRegions = [...contentRegions, ...chromeRegions, ...textElements];

      for (const control of controls) {
        const controlRect = rect(control);
        for (const protectedRegion of protectedRegions) {
          if (control.contains(protectedRegion) || protectedRegion.contains(control)) continue;
          const protectedRect = rect(protectedRegion);
          const area = intersection(controlRect, protectedRect);
          const smaller = Math.min(
            controlRect.width * controlRect.height,
            protectedRect.width * protectedRect.height
          );
          if (smaller > 0 && area / smaller > 0.02) {
            add(
              "error",
              "control-content-collision",
              `Visible controls overlap ${selectorPath(protectedRegion)}.`,
              control
            );
            break;
          }
        }
      }

      const animationMarkers = Array.from(slide.querySelectorAll("[data-anim]"));
      if (!slide.hasAttribute("data-static-slide") && animationMarkers.length === 0) {
        add(
          "error",
          "missing-default-animation",
          "Every non-static slide needs at least one replayable data-anim entry group.",
          slide
        );
      } else if (!slide.hasAttribute("data-static-slide") && animationMarkers.length < 2) {
        add(
          "warning",
          "thin-animation-sequence",
          "Use two purposeful entry groups when the slide contains both a headline and evidence.",
          slide
        );
      } else if (animationMarkers.length > 4) {
        add(
          "warning",
          "excessive-animation-groups",
          `Slide has ${animationMarkers.length} animation groups; prefer at most four.`,
          slide
        );
      }

      const htmlStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      if (
        document.documentElement.scrollWidth > window.innerWidth + tolerance &&
        htmlStyle.overflowX !== "hidden" &&
        bodyStyle.overflowX !== "hidden"
      ) {
        add("error", "horizontal-page-overflow", "The page can scroll horizontally.");
      }
      if (
        document.documentElement.scrollHeight > window.innerHeight + tolerance &&
        htmlStyle.overflowY !== "hidden" &&
        bodyStyle.overflowY !== "hidden"
      ) {
        add("error", "vertical-page-overflow", "The page can scroll vertically.");
      }

      const fxLayers = Array.from(
        slide.querySelectorAll("[data-fx], canvas.fx-layer, [data-region=\"fx\"]")
      ).filter(isVisible);
      for (const fx of fxLayers) {
        const style = getComputedStyle(fx);
        if (style.pointerEvents !== "none") {
          add("error", "fx-captures-pointer", "Canvas/background FX must use pointer-events:none.", fx);
        }
        if (Number(style.opacity) > 0.35) {
          add(
            "warning",
            "fx-opacity-high",
            `Canvas/background FX opacity is ${style.opacity}; keep it at or below 0.35.`,
            fx
          );
        }
      }

      return issues;
    },
    {
      slideSelector: options.slideSelector,
      stageSelector: options.stageSelector,
      profileName: profile.name,
      slideNumber,
    }
  );
}

async function inspectMotion(page, options, profile, slideNumber, expectedDisabled) {
  return page.evaluate(
    ({ slideSelector, profileName, slideNumber, expectedDisabled }) => {
      const slides = Array.from(document.querySelectorAll(slideSelector));
      const slide =
        slides.find((candidate) => {
          const style = getComputedStyle(candidate);
          const box = candidate.getBoundingClientRect();
          return style.display !== "none" && style.visibility !== "hidden" && box.width > 1;
        }) || slides[slideNumber - 1];
      if (!slide) return [];

      const issues = [];
      const elements = [slide, ...slide.querySelectorAll("[data-anim], [class*=\"anim-\"]")];
      for (const element of elements) {
        const style = getComputedStyle(element);
        const names = style.animationName.split(",").map((name) => name.trim());
        const durations = style.animationDuration
          .split(",")
          .map((value) => value.trim())
          .map((value) => (value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000));
        const active = names.some((name, index) => name !== "none" && (durations[index] || durations[0] || 0) > 0);
        if (expectedDisabled && active) {
          issues.push({
            severity: "error",
            code: profileName === "reduced-motion" ? "reduced-motion-active" : "export-animation-active",
            profile: profileName,
            slide: slideNumber,
            selector: element.id ? `#${CSS.escape(element.id)}` : element.tagName.toLowerCase(),
            detail:
              profileName === "reduced-motion"
                ? "Animation remains active with prefers-reduced-motion: reduce."
                : "Animation remains active in export mode.",
          });
        }
      }

      if (expectedDisabled) {
        const hiddenMarkers = Array.from(slide.querySelectorAll("[data-anim]")).filter((element) => {
          const style = getComputedStyle(element);
          return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) < 0.05;
        });
        for (const element of hiddenMarkers) {
          issues.push({
            severity: "error",
            code: "animation-content-hidden",
            profile: profileName,
            slide: slideNumber,
            selector: element.id ? `#${CSS.escape(element.id)}` : element.tagName.toLowerCase(),
            detail: "Animated content remains transparent when motion is disabled.",
          });
        }
      }
      return issues;
    },
    {
      slideSelector: options.slideSelector,
      profileName: profile.name,
      slideNumber,
      expectedDisabled,
    }
  );
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return;
  }
  if (!options.html) throw new Error("--html is required.");

  const htmlPath = path.resolve(options.html);
  if (!fs.existsSync(htmlPath)) throw new Error(`HTML file does not exist: ${htmlPath}`);

  if (options.report) options.report = path.resolve(options.report);
  if (options.screenshots) {
    options.screenshots = path.resolve(options.screenshots);
    fs.mkdirSync(options.screenshots, { recursive: true });
  }

  const { chromium } = requirePlaywright();
  const launchOptions = { headless: true };
  if (options.browser) launchOptions.executablePath = path.resolve(options.browser);
  const browser = await chromium.launch(launchOptions);
  const issues = [];
  const consoleErrors = new Set();

  const profiles = [
    { name: "baseline-1280", width: 1280, height: 720, full: false, exportMode: false },
    { name: "fullscreen-1920", width: 1920, height: 1080, full: true, exportMode: false },
    { name: "export-1280", width: 1280, height: 720, full: true, exportMode: true },
    { name: "export-1920", width: 1920, height: 1080, full: true, exportMode: true },
  ];

  try {
    const discoveryContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const discoveryPage = await discoveryContext.newPage();
    await discoveryPage.goto(buildUrl(htmlPath, 1, profiles[0]), { waitUntil: "load" });
    await settlePage(discoveryPage, 100);
    const slideCount = await discoveryPage.locator(options.slideSelector).count();
    await discoveryContext.close();
    if (!slideCount) {
      issues.push({
        severity: "error",
        code: "missing-slides",
        profile: "discovery",
        slide: 0,
        selector: options.slideSelector,
        detail: `No elements match "${options.slideSelector}".`,
      });
    }

    for (const profile of profiles) {
      const context = await browser.newContext({
        viewport: { width: profile.width, height: profile.height },
      });
      const page = await context.newPage();
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.add(`${profile.name}: ${message.text()}`);
      });
      page.on("pageerror", (error) => consoleErrors.add(`${profile.name}: ${error.message}`));

      for (let slideNumber = 1; slideNumber <= slideCount; slideNumber += 1) {
        await page.goto(buildUrl(htmlPath, slideNumber, profile), { waitUntil: "load" });
        await settlePage(page, profile.exportMode ? 100 : 900);
        issues.push(...(await inspectSlide(page, options, profile, slideNumber)));
        if (profile.exportMode) {
          issues.push(...(await inspectMotion(page, options, profile, slideNumber, true)));
        }
        if (options.screenshots && profile.exportMode) {
          const shot = path.join(
            options.screenshots,
            `${profile.name}-slide-${String(slideNumber).padStart(2, "0")}.png`
          );
          await page.screenshot({ path: shot });
        }
      }
      await context.close();
    }

    const reducedProfile = {
      name: "reduced-motion",
      width: 1280,
      height: 720,
      full: true,
      exportMode: false,
    };
    const reducedContext = await browser.newContext({
      viewport: { width: reducedProfile.width, height: reducedProfile.height },
      reducedMotion: "reduce",
    });
    const reducedPage = await reducedContext.newPage();
    for (let slideNumber = 1; slideNumber <= slideCount; slideNumber += 1) {
      await reducedPage.goto(buildUrl(htmlPath, slideNumber, reducedProfile), {
        waitUntil: "load",
      });
      await settlePage(reducedPage, 100);
      issues.push(...(await inspectMotion(reducedPage, options, reducedProfile, slideNumber, true)));
    }
    await reducedContext.close();

    for (const detail of consoleErrors) {
      issues.push({
        severity: "error",
        code: "browser-console-error",
        profile: "runtime",
        slide: 0,
        selector: "",
        detail,
      });
    }

    const report = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      html: htmlPath,
      profiles: profiles.map(({ name, width, height, full, exportMode }) => ({
        name,
        width,
        height,
        full,
        exportMode,
      })),
      summary: summarize(issues),
      issues,
    };

    if (options.report) {
      fs.mkdirSync(path.dirname(options.report), { recursive: true });
      fs.writeFileSync(options.report, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    }

    const { error, warning } = report.summary;
    process.stdout.write(
      `HTML deck QA: ${error} error(s), ${warning} warning(s)` +
        `${options.report ? ` - ${options.report}` : ""}\n`
    );
    for (const issue of issues.slice(0, 30)) {
      process.stdout.write(
        `[${issue.severity.toUpperCase()}] ${issue.code} ` +
          `${issue.profile}${issue.slide ? `/slide-${issue.slide}` : ""}: ${issue.detail}` +
          `${issue.selector ? ` (${issue.selector})` : ""}\n`
      );
    }
    if (issues.length > 30) process.stdout.write(`... ${issues.length - 30} more issue(s) in report.\n`);
    if (error > 0) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 2;
});
