import { detectPlatform } from "../core/adapters";
import { policyForUrl } from "../core/sitePolicy";
import { compactText, isLikelyEmptyValue, splitIdentifier } from "../shared/text";
import type { FieldDescriptor, InputKind, PageScan, PlatformId } from "../shared/types";

const FIELD_ID_ATTR = "data-bts-field-id";
const CONTROL_SELECTOR = [
  "input:not([type='hidden'])",
  "input[type='file']",
  "textarea",
  "select",
  "[contenteditable='true']",
  "[role='textbox']",
  "[role='combobox']",
  "[role='checkbox']",
  "[role='radio']"
].join(",");

export function scanPage(doc: Document = document): PageScan {
  clearFieldIds(doc);
  const platform = detectPlatform(doc.location?.href ?? window.location.href);
  const fields = scanFields(doc, platform);

  return {
    url: doc.location?.href ?? window.location.href,
    title: doc.title,
    platform,
    policy: policyForUrl(doc.location?.href ?? window.location.href),
    fields,
    scannedAt: new Date().toISOString()
  };
}

export function scanFields(doc: Document = document, platform: PlatformId = "generic"): FieldDescriptor[] {
  const candidates = queryDeep<HTMLElement>(doc, CONTROL_SELECTOR);
  const radioSeen = new Set<string>();
  const fields: FieldDescriptor[] = [];
  let index = 0;

  for (const element of candidates) {
    if (!shouldIncludeElement(element)) continue;

    const kind = getInputKind(element);
    if (kind === "radio") {
      const groupKey = radioGroupKey(element as HTMLInputElement);
      if (radioSeen.has(groupKey)) continue;
      radioSeen.add(groupKey);
    }

    const id = `bts-field-${index++}`;
    element.setAttribute(FIELD_ID_ATTR, id);
    const descriptor = createDescriptor(element, id, platform);
    fields.push(descriptor);
  }

  return fields;
}

export function queryByBtsId(id: string, root: ParentNode = document): HTMLElement | null {
  return queryDeep<HTMLElement>(root, `[${FIELD_ID_ATTR}="${id}"]`)[0] ?? null;
}

export function readElementValue(element: HTMLElement): string {
  if (element instanceof HTMLSelectElement) {
    return element.selectedOptions[0]?.textContent?.trim() || element.value;
  }

  if (element instanceof HTMLInputElement) {
    if (element.type === "checkbox") return element.checked ? "Yes" : "No";
    if (element.type === "radio") {
      const checked = getRadioGroup(element).find((radio) => radio.checked);
      return checked ? labelForElement(checked) || checked.value : "";
    }
    if (element.type === "file") return Array.from(element.files ?? []).map((file) => file.name).join(", ");
    return element.value;
  }

  if (element instanceof HTMLTextAreaElement) return element.value;
  if (element.isContentEditable) return element.textContent ?? "";
  return element.getAttribute("aria-valuetext") ?? element.textContent ?? "";
}

export function isEmptyField(element: HTMLElement): boolean {
  return isLikelyEmptyValue(readElementValue(element));
}

export function isElementVisible(element: HTMLElement): boolean {
  if (element instanceof HTMLInputElement && element.type === "file") return true;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function labelForElement(element: HTMLElement): string {
  const fromAria = [
    element.getAttribute("aria-label"),
    textFromAriaLabelledBy(element),
    inputLabels(element),
    closestLabelText(element),
    fieldsetLegend(element),
    nearbyLabelText(element),
    splitIdentifier(getName(element)),
    element.getAttribute("placeholder") ?? undefined
  ]
    .filter(Boolean)
    .map((value) => compactText(value, 220));

  return dedupeText(fromAria).join(" ").trim();
}

export function getRadioGroup(input: HTMLInputElement): HTMLInputElement[] {
  if (input.type !== "radio") return [input];
  const name = input.name;
  if (!name) return [input];
  const form = input.form ?? document;
  return Array.from(form.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${cssEscape(name)}"]`));
}

export function labelForRadioOption(input: HTMLInputElement): string {
  return labelForElement(input) || input.value;
}

function createDescriptor(element: HTMLElement, id: string, platform: PlatformId): FieldDescriptor {
  const label = labelForElement(element);
  const kind = getInputKind(element);
  const input = element instanceof HTMLInputElement ? element : undefined;
  const select = element instanceof HTMLSelectElement ? element : undefined;
  const options = kind === "select" ? selectOptions(select) : kind === "radio" && input ? getRadioGroup(input).map(labelForRadioOption) : [];

  return {
    id,
    selector: `[${FIELD_ID_ATTR}="${id}"]`,
    tagName: element.tagName.toLowerCase(),
    kind,
    inputType: input?.type,
    label,
    name: getName(element),
    placeholder: element.getAttribute("placeholder") ?? undefined,
    ariaLabel: element.getAttribute("aria-label") ?? undefined,
    required: isRequired(element),
    disabled: isDisabled(element),
    visible: isElementVisible(element),
    options,
    valuePreview: compactText(readElementValue(element), 120),
    context: contextForElement(element),
    platform
  };
}

function clearFieldIds(root: ParentNode): void {
  for (const element of queryDeep<HTMLElement>(root, `[${FIELD_ID_ATTR}]`)) {
    element.removeAttribute(FIELD_ID_ATTR);
  }
}

function queryDeep<T extends Element>(root: ParentNode, selector: string): T[] {
  const results: T[] = [];
  const seen = new Set<Element>();

  function visit(node: ParentNode): void {
    for (const element of Array.from(node.querySelectorAll<T>(selector))) {
      if (!seen.has(element)) {
        seen.add(element);
        results.push(element);
      }
    }

    for (const element of Array.from(node.querySelectorAll<HTMLElement>("*"))) {
      if (element.shadowRoot) visit(element.shadowRoot);
    }
  }

  visit(root);
  return results;
}

function shouldIncludeElement(element: HTMLElement): boolean {
  if (isDisabled(element)) return false;
  if (element instanceof HTMLInputElement && element.type === "submit") return false;
  if (element instanceof HTMLInputElement && element.type === "button") return false;
  if (element instanceof HTMLInputElement && element.type === "reset") return false;
  if (element.getAttribute("aria-hidden") === "true") return false;
  return isElementVisible(element) || (element instanceof HTMLInputElement && element.type === "file");
}

function getInputKind(element: HTMLElement): InputKind {
  if (element instanceof HTMLTextAreaElement) return "textarea";
  if (element instanceof HTMLSelectElement) return "select";
  if (element instanceof HTMLInputElement) {
    if (element.type === "email") return "email";
    if (element.type === "tel") return "tel";
    if (element.type === "url") return "url";
    if (element.type === "file") return "file";
    if (element.type === "date") return "date";
    if (element.type === "number") return "number";
    if (element.type === "radio") return "radio";
    if (element.type === "checkbox") return "checkbox";
    return "text";
  }
  const role = element.getAttribute("role");
  if (role === "combobox") return "combobox";
  if (role === "checkbox") return "checkbox";
  if (role === "radio") return "radio";
  if (role === "textbox" || element.isContentEditable) return "text";
  return "unknown";
}

function inputLabels(element: HTMLElement): string | undefined {
  const labels = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement
    ? Array.from(element.labels ?? [])
    : [];
  return labels.map((label) => label.textContent?.trim()).filter(Boolean).join(" ");
}

function textFromAriaLabelledBy(element: HTMLElement): string | undefined {
  const ids = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
  const text = ids
    .map((id) => document.getElementById(id)?.textContent?.trim())
    .filter(Boolean)
    .join(" ");
  return text || undefined;
}

function closestLabelText(element: HTMLElement): string | undefined {
  const label = element.closest("label");
  return label?.textContent?.trim();
}

function fieldsetLegend(element: HTMLElement): string | undefined {
  const legend = element.closest("fieldset")?.querySelector("legend");
  return legend?.textContent?.trim();
}

function nearbyLabelText(element: HTMLElement): string | undefined {
  const id = element.id;
  if (id) {
    const explicit = document.querySelector(`label[for="${cssEscape(id)}"]`)?.textContent?.trim();
    if (explicit) return explicit;
  }

  let current: HTMLElement | null = element.parentElement;
  for (let depth = 0; current && depth < 5; depth += 1) {
    const text = compactText(current.innerText || current.textContent || "", 320);
    if (text && text.length < 320) return text;
    current = current.parentElement;
  }

  return undefined;
}

function contextForElement(element: HTMLElement): string {
  const chunks = [labelForElement(element)];
  let current: HTMLElement | null = element.parentElement;

  for (let depth = 0; current && depth < 4; depth += 1) {
    const text = current.innerText || current.textContent || "";
    if (text && text.length < 1200) chunks.push(text);
    current = current.parentElement;
  }

  return compactText(dedupeText(chunks).join(" "), 900);
}

function selectOptions(select?: HTMLSelectElement): string[] {
  if (!select) return [];
  return Array.from(select.options)
    .filter((option) => !option.disabled)
    .map((option) => option.textContent?.trim() || option.value)
    .filter((value) => value && !isLikelyEmptyValue(value));
}

function getName(element: HTMLElement): string | undefined {
  return (
    element.getAttribute("name") ??
    element.getAttribute("id") ??
    element.getAttribute("data-qa") ??
    element.getAttribute("data-testid") ??
    undefined
  );
}

function isRequired(element: HTMLElement): boolean {
  return (
    element.hasAttribute("required") ||
    element.getAttribute("aria-required") === "true" ||
    /\brequired\b/i.test(labelForElement(element)) ||
    /\*/.test(labelForElement(element))
  );
}

function isDisabled(element: HTMLElement): boolean {
  return (
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-disabled") === "true" ||
    (element instanceof HTMLInputElement && element.disabled) ||
    (element instanceof HTMLTextAreaElement && element.disabled) ||
    (element instanceof HTMLSelectElement && element.disabled)
  );
}

function radioGroupKey(input: HTMLInputElement): string {
  return input.name ? `name:${input.name}` : `element:${input.id || input.value || Math.random()}`;
}

function dedupeText(values: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const trimmed = value?.replace(/\s+/g, " ").trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    output.push(trimmed);
  }
  return output;
}

function cssEscape(value: string): string {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&");
}
