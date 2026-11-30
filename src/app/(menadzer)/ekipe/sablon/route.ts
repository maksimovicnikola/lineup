import { teamTemplateWorkbook } from "@/infrastructure/excel/team-sheet";
import { requireManager } from "@/server/deps";

export async function GET() {
  await requireManager();
  const file = await teamTemplateWorkbook();
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="lineup-ekipe.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
