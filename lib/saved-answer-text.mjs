/** @param {string} s */
export const clean = (s) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "�").replaceAll("\u0000", "").trim();

/** @param {string} value */
export const comparableAnswer = (value) => clean(value).replace(/\r\n?/g, "\n");
