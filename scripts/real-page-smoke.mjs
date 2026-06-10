import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const fill = process.argv.includes("--fill");
const contentScript = resolve("dist/content/contentScript.js");

if (!existsSync(contentScript)) {
  console.error("Build dist/content/contentScript.js before running real-page smoke probes.");
  process.exit(1);
}

const targets = [
  {
    name: "Greenhouse Robinhood",
    platform: "greenhouse",
    url: "https://boards.greenhouse.io/robinhood/jobs/7975526",
    minFields: 8,
    minFillable: 4
  },
  {
    name: "Lever Instrumentl",
    platform: "lever",
    url: "https://jobs.lever.co/Instrumentl/6fa7b6d7-7e64-429a-80ea-4f70469d7584",
    minFields: 4,
    minFillable: 3
  },
  {
    name: "Ashby Deepgram",
    platform: "ashby",
    url: "https://jobs.ashbyhq.com/Deepgram/7c7064bb-2bf0-4f64-81cc-14afe79a15c1/application?employmentType=FullTime",
    minFields: 4,
    minFillable: 3
  }
];

const browser = await chromium.launch({ headless: true });
const results = [];

try {
  for (const target of targets) {
    const page = await browser.newPage();
    try {
      page.setDefaultTimeout(30_000);
      await page.addInitScript({ path: contentScript });
      await page.goto(target.url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2_000);
      await revealApplicationForm(page);

      const result = await page.evaluate(async ({ shouldFill }) => {
        const plan = window.__BTS_TEST__.planWithSampleProfile();
        const safeItems = plan.items.filter((item) => item.action === "fill");
        const fillResults = shouldFill ? window.__BTS_TEST__.fillSampleSafeFields() : [];
        const verification = shouldFill ? window.__BTS_TEST__.verifySamplePlan() : null;
        return {
          platform: plan.platform,
          fieldCount: plan.summary.total,
          fillable: plan.summary.fillable,
          review: plan.summary.review,
          unsupported: plan.summary.unsupported,
        labels: plan.items.slice(0, 12).map((item) => `${item.action}/${item.confidence}/${item.kind}/${item.intent}:${item.label}`),
          fillOk: fillResults.filter((item) => item.ok).length,
          fillAttempted: fillResults.length,
          verification
        };
      }, { shouldFill: fill });

      const pass =
        result.platform === target.platform &&
        result.fieldCount >= target.minFields &&
        result.fillable >= target.minFillable &&
        (!fill || result.fillOk >= Math.min(target.minFillable, result.fillAttempted));

      results.push({ target, result, pass });
    } catch (error) {
      results.push({
        target,
        result: {
          platform: "error",
          fieldCount: 0,
          fillable: 0,
          review: 0,
          unsupported: 0,
          labels: [],
          fillOk: 0,
          fillAttempted: 0,
          error: error instanceof Error ? error.message : String(error)
        },
        pass: false
      });
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

for (const { target, result, pass } of results) {
  console.log(`${pass ? "PASS" : "FAIL"} ${target.name}`);
  console.log(`  platform=${result.platform} fields=${result.fieldCount} fillable=${result.fillable} review=${result.review} unsupported=${result.unsupported}`);
  if (fill) {
    console.log(`  fill=${result.fillOk}/${result.fillAttempted} verification=${result.verification?.status ?? "n/a"}`);
  }
  if (result.error) {
    console.log(`  error=${result.error}`);
  }
  console.log(`  sample=${result.labels.slice(0, 4).join(" | ")}`);
}

if (results.some((entry) => !entry.pass)) {
  process.exit(1);
}

async function revealApplicationForm(page) {
  const selectors = [
    "text=/apply for this job/i",
    "text=/apply for this role/i",
    "text=/apply for this position/i",
    "text=/apply now/i"
  ];

  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if (await locator.count().catch(() => 0)) {
      await locator.click({ trial: true }).catch(() => undefined);
      await locator.click().catch(() => undefined);
      await page.waitForTimeout(1_000);
      break;
    }
  }

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(800);
}
