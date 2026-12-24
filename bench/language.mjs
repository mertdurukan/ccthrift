// Usage: node bench/language.mjs [MODEL]
// How many tokens the same bug report takes in each language: input tokens of a one-word request with the text, minus the same request without it.
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

const model = process.argv[2] ?? "claude-sonnet-5-6";
const TEXTS = {
  English: "Customers report that the monthly report is wrong when an order is cancelled after the invoice was sent. The cancelled amount is still counted as income, and the refund appears in the next month. Find the cause, fix it, and add a test that fails without the fix. Do not change the format of the report, because other systems read it. When you finish, tell me briefly what was wrong, what you changed and whether anything still needs my attention.",
  Turkish: "Müşteriler, fatura gönderildikten sonra bir sipariş iptal edildiğinde aylık raporun yanlış çıktığını bildiriyor. İptal edilen tutar hâlâ gelir olarak sayılıyor ve iade sonraki ayda görünüyor. Nedenini bul, düzelt ve düzeltme olmadan başarısız olan bir test ekle. Raporun biçimini değiştirme, çünkü onu başka sistemler okuyor. Bitirince neyin yanlış olduğunu, neyi değiştirdiğini ve ilgilenmem gereken bir şey kalıp kalmadığını kısaca anlat.",
  Chinese: "客户反映，如果订单在发票发出之后被取消，月度报告就会出错。被取消的金额仍然计为收入，而退款却出现在下个月。请找出原因并修复，再添加一个在没有修复时会失败的测试。不要更改报告的格式，因为其他系统会读取它。完成后，请简要告诉我哪里出了问题、你改了什么，以及是否还有需要我处理的事情。",
  Japanese: "請求書の送付後に注文がキャンセルされると、月次レポートが正しくないという報告が顧客から届いています。キャンセルされた金額がまだ収入として計上され、返金は翌月に表示されます。原因を見つけて修正し、修正がなければ失敗するテストを追加してください。他のシステムが読み取るため、レポートの形式は変更しないでください。完了したら、何が問題だったか、何を変更したか、まだ私の対応が必要なことがあるかを簡潔に教えてください。",
  Spanish: "Los clientes informan de que el informe mensual es incorrecto cuando un pedido se cancela después de enviar la factura. El importe cancelado se sigue contando como ingreso y el reembolso aparece en el mes siguiente. Encuentra la causa, corrígela y añade una prueba que falle sin la corrección. No cambies el formato del informe, porque otros sistemas lo leen. Cuando termines, dime brevemente qué estaba mal, qué cambiaste y si queda algo que requiera mi atención.",
  German: "Kunden melden, dass der Monatsbericht falsch ist, wenn eine Bestellung nach dem Versand der Rechnung storniert wird. Der stornierte Betrag wird weiterhin als Einnahme gezählt, und die Rückerstattung erscheint erst im nächsten Monat. Finde die Ursache, behebe sie und füge einen Test hinzu, der ohne die Korrektur fehlschlägt. Ändere das Format des Berichts nicht, weil andere Systeme ihn lesen. Sag mir am Ende kurz, was falsch war, was du geändert hast und ob noch etwas meine Aufmerksamkeit braucht.",
};

function count(text) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.CLAUDE_BIN ?? "claude", ["-p", "--model", model, "--output-format", "json", "--setting-sources", "",
      "--strict-mcp-config", "--tools", "", "--system-prompt", "Reply with: ok"], { cwd: tmpdir() });
    let out = "";
    child.stdout.on("data", (part) => (out += part));
    child.on("close", () => {
      try {
        const { usage } = JSON.parse(out);
        resolve(usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens);
      } catch (error) { reject(new Error(`${error.message}: ${out.slice(0, 300)}`)); }
    });
    child.stdin.end(`Reply with: ok\n${text}`);
  });
}

const empty = await count("");
const counts = await Promise.all(Object.entries(TEXTS).map(async ([language, text]) => [language, text.length, (await count(text)) - empty]));
const english = counts[0][2];
console.log("| Language | Characters | Tokens | Against English |\n|---|---|---|---|");
for (const [language, length, tokens] of counts.sort((a, b) => a[2] - b[2])) {
  const change = Math.round((tokens / english - 1) * 100);
  console.log(`| ${language} | ${length} | ${tokens} | ${change > 0 ? "+" : ""}${change}% |`);
}
