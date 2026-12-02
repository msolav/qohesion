// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Locale } from "./i18n/negotiate.js";
import { optionLabel } from "./option-labels.js";
import { approvalText } from "./ticks.js";

/** What a stored answer says, in words: the label of the option chosen, or for approval the labels of the options approved, or `none` when no option is. */
export function answerText(
  locale: Locale,
  question: { readonly type: string; readonly options: readonly { readonly id: string; readonly label: string | null }[] },
  stored: string | undefined,
  none: string,
): string {
  if (question.type === "multiple") return approvalText(stored ?? "", question.options, (o) => optionLabel(locale, o as { id: string; label: string | null }), none);
  const option = question.options.find((o) => o.id === stored);
  return option ? optionLabel(locale, option) : (stored ?? "");
}
