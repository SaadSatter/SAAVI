import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { demoDataset } from "../../src/lib/demo";
import { emptyDataset, type Dataset } from "../../src/lib/schema";

const imported:Dataset = {
  ...emptyDataset,
  repositories:[{id:"browser-qa-repo",alias:"Browser QA"}],
  runs:[{id:"browser-qa-run",repoId:"browser-qa-repo",source:"offline",status:"blocked",calls:[],tests:[],repairs:[],verifications:[],events:[]}],
};
const file = (value:unknown) => ({name:"telemetry.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))});

test("landing, architecture, navigation and inspector",async ({page})=>{
  const errors: string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{ if(message.type() === "error" && /hydrat/i.test(message.text())) errors.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading",{level:1})).toContainText("finding bugs");
  const tabs=page.getByRole("tablist",{name:"Review lifecycle"});
  await tabs.getByRole("tab").first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab").nth(1)).toHaveAttribute("aria-selected","true");
  await page.getByRole("navigation",{name:"Product",exact:true}).getByRole("link",{name:"Architecture"}).click();
  await expect(page.getByRole("heading",{name:"Architecture Explorer"})).toBeVisible();
  await page.getByRole("combobox",{name:"Inspect component"}).selectOption("repair");
  await expect(page.getByRole("complementary",{name:"Component inspector"}).getByRole("heading",{level:2})).toContainText(/repair/i);
  await page.getByRole("button",{name:"Play walkthrough"}).click();
  await expect(page.getByText(/Illustrative walkthrough/)).toBeVisible();
  await page.getByRole("button",{name:"Reset walkthrough"}).click();
  await expect(page.getByRole("complementary",{name:"Component inspector"}).getByRole("heading",{level:2})).toContainText(/controller/i);
  expect(errors).toEqual([]);
});

test("dashboard filters, repository history, run retries and event filtering",async ({page})=>{
  await page.goto("/dashboard");
  await expect(page.getByRole("heading",{name:"Observability"})).toBeVisible();
  const outcomes=page.getByRole("heading",{name:"Run outcomes"}).locator("..");
  await expect(outcomes).toContainText("30 recorded runs");
  const repo=page.getByRole("combobox",{name:"Repository"});
  await repo.selectOption("demo-meridian");
  const matches=demoDataset.runs.filter(r=>r.repoId==="demo-meridian");
  await expect(outcomes).toContainText(`${matches.length} recorded runs`);
  await page.getByRole("combobox",{name:"Time range"}).selectOption("7");
  const weekly=matches.filter(r=>r.startedAt && Date.parse(r.startedAt)>=Date.parse("2026-11-26"));
  await expect(outcomes).toContainText(`${weekly.length} recorded runs`);
  await page.getByRole("navigation",{name:"Studio"}).getByRole("link",{name:"Repositories"}).click();
  await expect(page.getByRole("heading",{name:"Repositories",exact:true})).toBeVisible();
  await page.getByRole("link",{name:"meridian-api",exact:true}).click();
  await expect(page.getByRole("heading",{name:"meridian-api"})).toBeVisible();
  await page.getByRole("link",{name:/run-1042/}).click();
  await expect(page.getByRole("heading",{name:"run-1042"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Repair attempts"})).toBeVisible();
  await expect(page.getByText(/tests? failed/i).first()).toBeVisible();
  await page.getByRole("combobox",{name:"Event type"}).selectOption("after_test");
  await expect(page.getByText(/2 of \d+ audit events/)).toBeVisible();
  const row=page.getByRole("region",{name:"Execution timeline"}).locator("summary").first();
  await row.click();
  await expect(row.locator("..")).toHaveAttribute("open","");
});

test("evaluation split, trial details and source isolation",async ({page})=>{
  await page.goto("/evaluation");
  await expect(page.getByRole("heading",{name:"Evaluation Lab"})).toBeVisible();
  const matrix=page.getByRole("region",{name:"Trial outcome matrix"});
  await expect(matrix.getByText("Empty filter set",{exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Dataset split"}).selectOption("development");
  await expect(matrix.getByText("Pagination boundaries",{exact:true})).toBeVisible();
  await expect(matrix.getByText("Empty filter set",{exact:true})).toHaveCount(0);
  await matrix.getByRole("button",{name:/Pagination boundaries.*Trial 1/}).first().click();
  await expect(page.getByRole("region",{name:"Selected trial details"})).toBeVisible();
  await page.getByRole("combobox",{name:"Dataset",exact:true}).selectOption("benchmark");
  await expect(matrix).toHaveCount(0);
});

test("browser import validates, deduplicates and persists sanitized input",async ({page})=>{
  await page.goto("/dashboard");
  await page.getByRole("button",{name:"Import JSON"}).click();
  const dialog=page.getByRole("dialog",{name:"Import telemetry"});
  const field=dialog.locator('input[type="file"]');
  await field.setInputFiles(file({...imported,prompt:"private"}));
  await expect(dialog.getByRole("alert")).toContainText("Invalid telemetry");
  await field.setInputFiles(file(imported));
  await expect(dialog.getByRole("status")).toContainText("1 added");
  await field.setInputFiles(file(imported));
  await expect(dialog.getByRole("status")).toContainText("0 added · 1 already imported");
  await dialog.getByRole("button",{name:"Close import dialogue"}).click();
  await expect(page.getByRole("combobox",{name:"Dataset",exact:true})).toHaveValue("offline");
  await page.reload();
  await expect(page.getByRole("combobox",{name:"Dataset",exact:true})).toHaveValue("offline");
  await page.goto("/runs/browser-qa-run");
  await expect(page.getByRole("heading",{name:"browser-qa-run"})).toBeVisible();
  await expect(page.getByText("No timestamped audit events were provided.")).toBeVisible();
});

test("conflicting browser imports surface a visible recovery path",async ({page})=>{
  const clash={...demoDataset,runs:[{...demoDataset.runs[0],status:"failed"}],benchmarks:[]};
  await page.goto("/dashboard");
  await page.evaluate(value=>localStorage.setItem("saavi-studio:telemetry:v1",value),JSON.stringify(clash));
  await page.reload();
  const alert=page.getByRole("alert").filter({hasText:"conflicts with bundled records"});
  await expect(alert).toBeVisible();
  await alert.getByRole("button",{name:"Clear browser imports"}).click();
  await expect(alert).toHaveCount(0);
});

test("mobile layout and responsive navigation",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  for (const path of ["/","/architecture","/dashboard","/runs/run-1042","/evaluation","/docs"]) {
    await page.goto(path);
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),path).toBeLessThanOrEqual(391);
    if (path === "/") {
      expect(await page.locator(".circuit-board").evaluate(board => {
        const panel = board.getBoundingClientRect();
        return Array.from(board.querySelectorAll("button")).every(button => {
          const node = button.getBoundingClientRect();
          return node.left >= panel.left && node.right <= panel.right;
        });
      })).toBe(true);
    }
  }
  await page.getByRole("button",{name:"Open navigation"}).click();
  await page.getByRole("navigation",{name:"Studio"}).getByRole("link",{name:"Agents"}).click();
  await expect(page.getByRole("heading",{name:"Agent Explorer"})).toBeVisible();
  await page.getByRole("link",{name:/Correctness reviewer/}).first().click();
  await expect(page.getByRole("heading",{level:1})).toContainText(/correctness/i);
});

test("captures key pages when requested",async ({page})=>{
  const directory=process.env.STUDIO_SCREENSHOTS;
  test.skip(!directory,"Set STUDIO_SCREENSHOTS to capture screenshots.");
  await mkdir(directory!,{recursive:true});
  for (const [slug,path] of Object.entries({landing:"/",architecture:"/architecture",observability:"/dashboard",run:"/runs/run-1042",evaluation:"/evaluation"})) {
    await page.goto(path);
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    if (slug === "architecture") await expect(page.locator(".react-flow__node").first()).toBeVisible();
    if (slug === "observability") await expect(page.locator(".recharts-surface").first()).toBeVisible();
    await page.screenshot({path:join(directory!,slug+".png"),animations:"disabled",fullPage:slug === "run"});
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto("/dashboard");
  await expect(page.getByRole("heading",{name:"Observability"})).toBeVisible();
  await page.screenshot({path:join(directory!,"observability-mobile.png"),animations:"disabled"});
});
