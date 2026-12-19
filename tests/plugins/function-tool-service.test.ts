import fs from "fs";
import { FunctionToolService } from "@/features/plugins/store/plugin";

describe("FunctionToolService smoke", () => {
  test("generates tools and funcs for builtin specs", () => {
    const reg = JSON.parse(
      fs.readFileSync("public/plugins.json", "utf-8"),
    ) as { id: string; name: string; schema: string }[];
    let total = 0;
    for (const item of reg) {
      const content = fs.readFileSync(`public${item.schema}`, "utf-8");
      const svc = FunctionToolService.add(
        {
          id: item.id,
          title: item.name,
          version: "1.0.0",
          content,
          builtin: true,
          createdAt: 0,
        },
        true,
      );
      expect(svc.tools.length).toBe(svc.length);
      expect(Object.keys(svc.funcs).length).toBe(svc.length);
      total += svc.length;
    }
    expect(total).toBeGreaterThan(50);
  });
});
