import { optionMatches, normalizeText } from "../shared/text";
import type { ApplicationReceipt, FillResult, PlanItem, VerificationIssue, VerificationReport } from "../shared/types";
import { detectPlatform } from "../core/adapters";
import {
  getRadioGroup,
  isEmptyField,
  labelForElement,
  labelForRadioOption,
  queryByBtsId,
  readElementValue
} from "./dom";

export function fillFields(items: PlanItem[]): FillResult[] {
  return items.map((item) => fillField(item));
}

export function verifyPage(items: PlanItem[]): VerificationReport {
  const issues: VerificationIssue[] = [];
  const checkedItems = items.filter((item) => item.action === "fill" || item.action === "review");

  for (const item of checkedItems) {
    const element = queryByBtsId(item.fieldId);
    if (!element) {
      issues.push({ fieldId: item.fieldId, severity: "blocking", message: `Field not found: ${item.label}` });
      continue;
    }

    if (item.value && !elementMatchesValue(element, item.value)) {
      issues.push({
        fieldId: item.fieldId,
        severity: item.sensitive ? "review" : "blocking",
        message: `Value did not verify for ${item.label}.`
      });
    }

    if (isInvalid(element)) {
      issues.push({ fieldId: item.fieldId, severity: "blocking", message: `Browser validation failed for ${item.label}.` });
    }
  }

  for (const element of requiredElements()) {
    if (element instanceof HTMLInputElement && element.type === "file") continue;
    if (isEmptyField(element)) {
      issues.push({
        fieldId: element.getAttribute("data-bts-field-id") ?? undefined,
        severity: "blocking",
        message: `Required field is empty: ${labelForElement(element) || element.getAttribute("name") || "unnamed field"}.`
      });
    }
  }

  issues.push(...findVisibleErrors());

  const blocking = issues.some((issue) => issue.severity === "blocking");
  const review = issues.some((issue) => issue.severity === "review");

  return {
    status: blocking ? "blocked" : review ? "review" : "pass",
    checkedAt: new Date().toISOString(),
    filledCount: checkedItems.length,
    issueCount: issues.length,
    issues
  };
}

export function captureReceipt(items: PlanItem[] = []): ApplicationReceipt {
  const text = findConfirmationText();
  return {
    id: crypto.randomUUID(),
    url: window.location.href,
    title: document.title,
    platform: detectPlatform(window.location.href),
    capturedAt: new Date().toISOString(),
    confirmationText: text,
    answers: items.map(({ fieldId, label, intent, value, confidence }) => ({ fieldId, label, intent, value, confidence }))
  };
}

function fillField(item: PlanItem): FillResult {
  if (item.action === "skip" || item.action === "unsupported") {
    return { fieldId: item.fieldId, ok: false, action: item.action, message: item.reason };
  }

  const element = queryByBtsId(item.fieldId);
  if (!element) return { fieldId: item.fieldId, ok: false, action: item.action, message: "Field is no longer present on the page." };
  if (!item.value) return { fieldId: item.fieldId, ok: false, action: item.action, message: "No value was available to fill." };

  try {
    if (element instanceof HTMLSelectElement) {
      return fillSelect(element, item);
    }

    if (element instanceof HTMLInputElement && element.type === "radio") {
      return fillRadio(element, item);
    }

    if (element instanceof HTMLInputElement && element.type === "checkbox") {
      setChecked(element, wantsAffirmative(item.value));
      return { fieldId: item.fieldId, ok: true, action: item.action, message: "Checkbox updated." };
    }

    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      setNativeValue(element, item.value);
      emitInputEvents(element);
      return { fieldId: item.fieldId, ok: elementMatchesValue(element, item.value), action: item.action, message: "Value filled." };
    }

    if (element.isContentEditable) {
      element.textContent = item.value;
      emitInputEvents(element);
      return { fieldId: item.fieldId, ok: true, action: item.action, message: "Editable text filled." };
    }

    if (element.getAttribute("role") === "combobox" || element.getAttribute("role") === "textbox") {
      setNativeValue(element as HTMLInputElement, item.value);
      emitInputEvents(element);
      return { fieldId: item.fieldId, ok: true, action: item.action, message: "Custom text field filled; verify selection." };
    }

    return { fieldId: item.fieldId, ok: false, action: item.action, message: "Unsupported element type." };
  } catch (error) {
    return {
      fieldId: item.fieldId,
      ok: false,
      action: item.action,
      message: error instanceof Error ? error.message : "Unknown fill error."
    };
  }
}

function fillSelect(select: HTMLSelectElement, item: PlanItem): FillResult {
  const desired = item.optionValue ?? item.value ?? "";
  const option = Array.from(select.options).find((candidate) => optionMatches(candidate.textContent ?? candidate.value, desired));

  if (!option) {
    return { fieldId: item.fieldId, ok: false, action: item.action, message: `No matching select option for "${desired}".` };
  }

  select.value = option.value;
  option.selected = true;
  emitInputEvents(select);
  return { fieldId: item.fieldId, ok: true, action: item.action, message: `Selected ${option.textContent?.trim() || option.value}.` };
}

function fillRadio(firstRadio: HTMLInputElement, item: PlanItem): FillResult {
  const desired = item.optionValue ?? item.value ?? "";
  const option = getRadioGroup(firstRadio).find((radio) => optionMatches(labelForRadioOption(radio), desired) || optionMatches(radio.value, desired));

  if (!option) {
    return { fieldId: item.fieldId, ok: false, action: item.action, message: `No matching radio option for "${desired}".` };
  }

  setChecked(option, true);
  return { fieldId: item.fieldId, ok: true, action: item.action, message: `Selected ${labelForRadioOption(option) || option.value}.` };
}

function setNativeValue(element: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  descriptor?.set?.call(element, value);
  if (!descriptor?.set) element.value = value;
}

function setChecked(element: HTMLInputElement, checked: boolean): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "checked");
  descriptor?.set?.call(element, checked);
  if (!descriptor?.set) element.checked = checked;
  emitInputEvents(element);
}

function emitInputEvents(element: HTMLElement): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  element.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
}

function elementMatchesValue(element: HTMLElement, expected: string): boolean {
  const actual = normalizeText(readElementValue(element));
  const wanted = normalizeText(expected);
  return actual === wanted || actual.includes(wanted) || wanted.includes(actual);
}

function isInvalid(element: HTMLElement): boolean {
  const invalid = element.getAttribute("aria-invalid") === "true";
  const validity = "validity" in element && (element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).validity
    ? !(element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).validity.valid
    : false;
  return invalid || validity;
}

function findVisibleErrors(): VerificationIssue[] {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      "[role='alert'], .error, .errors, .field-error, .validation-error, [aria-invalid='true'], [data-testid*='error' i]"
    )
  );

  return nodes
    .map((node) => node.innerText || node.textContent || "")
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter((text) => text.length > 0 && /required|invalid|select|upload|enter|must|please|error/i.test(text))
    .slice(0, 10)
    .map((message) => ({ severity: "blocking" as const, message }));
}

function requiredElements(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(
      "input[required], textarea[required], select[required], [aria-required='true']"
    )
  ).filter((element) => !(element instanceof HTMLInputElement && ["hidden", "submit", "button", "reset"].includes(element.type)));
}

function findConfirmationText(): string | undefined {
  const bodyText = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
  const match = bodyText.match(/(application submitted|thank you for applying|thanks for applying|we received your application|your application has been received)[^.]{0,160}/i);
  return match?.[0];
}

function wantsAffirmative(value: string): boolean {
  return /^(yes|true|i agree|agree|checked)$/i.test(value.trim());
}
