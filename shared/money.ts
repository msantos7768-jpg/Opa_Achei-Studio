/**
* Validação de valores monetários digitados no cadastro de produtos.
*
* Regras do produto: aceitar apenas números no padrão brasileiro
* ("899,90", "1.299,00", "1299.90"), recusando negativos, letras e
* caracteres especiais. Fonte única para o cliente (pop-up de aviso) e
* para o servidor (nunca confiar só no navegador).
*/
/** Teto comercial aceito em um campo de preço. */
export const MONEY_MAX = 9_999_999.99;
export const MONEY_MAX_LABEL = "R$ 9.999.999,99";
export type MoneyErrorCode =
| "empty"
| "negative"
| "letters"
| "symbols"
| "format"
| "decimals"
| "zero"
| "too-big";
export interface MoneyError {
code: MoneyErrorCode;
message: string;
}
export interface MoneyParseSuccess {
ok: true;
value: number | null;
}
export interface MoneyParseFailure {
ok: false;
error: MoneyError;
}
export type MoneyParseResult = MoneyParseSuccess | MoneyParseFailure;
export interface MoneyParseOptions {
required?: boolean;
}
export const MONEY_MESSAGES: Record<MoneyErrorCode, string> = {
empty: "Informe o preço atual.",
negative: "Valor negativo não é aceito. Informe um preço maior que zero.",
letters: "Letras não são aceitas. Digite apenas números, com vírgula para os centavos.",
symbols: "Caracteres especiais não são aceitos. Remova símbolos como R$, %, $ ou espaços.",
format: "Formato não aceito. Use, por exemplo, 899,90 ou 1.299,00.",
decimals: "Use no máximo duas casas decimais. Exemplo: 899,90.",
zero: "O preço precisa ser maior que zero.",
"too-big": `O valor passa do limite de ${MONEY_MAX_LABEL}.`,
};
function fail(code: MoneyErrorCode): MoneyParseResult {
return { ok: false, error: { code, message: MONEY_MESSAGES[code] } };
}
/** "1.299" ou "12.345.678" — pontos usados como separador de milhar. */
function isThousands(value: string): boolean {
return /^\d{1,3}(\.\d{3})+$/.test(value);
}
/**
* Lê um valor digitado pelo usuário.
* Retorna `value: null` para campo opcional vazio.
*/
export function parseMoneyInput(
raw: string | null | undefined,
options: { required?: boolean } = {},
): MoneyParseResult {
const trimmed = (raw ?? "").trim();
if (!trimmed) {
return options.required ? fail("empty") : { ok: true, value: null };
}
// Negativo: hífen, meia-risca, travessão ou notação contábil entre parênteses
if (/[-−–—]/.test(trimmed) || /^\(.*\)$/.test(trimmed)) {
return fail("negative");
}
if (/[^\d.,]/.test(trimmed)) {
// "R$ 899,90", "50%", "€10" são símbolos; "12 reais" é letra.
if (/[$€£¥%]|R\$/i.test(trimmed)) return fail("symbols");
return /[a-zA-ZÀ-ÿ]/.test(trimmed) ? fail("letters") : fail("symbols");
}
const hasComma = trimmed.includes(",");
const hasDot = trimmed.includes(".");
let integerPart = trimmed;
let decimals = "";
if (hasComma) {
const parts = trimmed.split(",");
if (parts.length > 2) return fail("format");
integerPart = parts[0];
decimals = parts[1] ?? "";
if (hasDot) {
if (!isThousands(integerPart)) return fail("format");
integerPart = integerPart.replace(/\./g, "");
}
if (decimals.length > 2) return fail("decimals");
} else if (hasDot) {
const parts = trimmed.split(".");
if (parts.length === 2) {
const [left, right] = parts;
if (right.length === 3) {
// "1.299" e "12.999" são milhares no padrão brasileiro.
integerPart = left + right;
decimals = "";
} else if (right.length > 0 && right.length <= 2) {
integerPart = left;
decimals = right;
} else if (right.length === 0) {
return fail("format");
} else {
return fail("decimals");
}
} else {
if (!isThousands(trimmed)) return fail("format");
integerPart = trimmed.replace(/\./g, "");
}
}
if (integerPart === "") integerPart = "0";
if (!/^\d+$/.test(integerPart)) return fail("format");
if (integerPart.length > 9) return fail("too-big");
const value = Number(`${integerPart}${decimals ? `.${decimals}` : ""}`);
if (!Number.isFinite(value)) return fail("format");
if (value <= 0) return fail("zero");
if (value > MONEY_MAX) return fail("too-big");
return { ok: true, value: Math.round(value * 100) / 100 };
}
/** Validação de um número já convertido (usada no servidor). */
export function moneyNumberError(value: number): MoneyError | null {
if (!Number.isFinite(value)) {
return { code: "format", message: MONEY_MESSAGES.format };
}
if (value < 0) return { code: "negative", message: MONEY_MESSAGES.negative };
if (value === 0) return { code: "zero", message: MONEY_MESSAGES.zero };
if (value > MONEY_MAX) return { code: "too-big", message: MONEY_MESSAGES["too-big"] };
if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) {
return { code: "decimals", message: MONEY_MESSAGES.decimals };
}
return null;
}
/** Converte um número (ou decimal do banco) para o texto do field ("1.299,00"). */
export function formatMoneyInput(value: number | string | null | undefined): string {
if (value === null || value === undefined) return "";
const numeric = Number(value);
if (!Number.isFinite(numeric)) return "";
const [integer, decimals] = numeric.toFixed(2).split(".");
const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
return `${grouped},${decimals}`;
}
/** Nome do produto: precisa ter ao menos duas letras e nada de só símbolos. */
export function productNameError(raw: string): string | null {
const trimmed = raw.trim();
if (trimmed.length < 2) return "Informe o nome do produto.";
if (!/[a-zA-ZÀ-ÿ]{2}/.test(trimmed)) {
return "O nome precisa ter letras. Símbolos e números sozinhos não são aceitos.";
}
return null;
}
