// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ATTESTATION_VERSION } from "./attestation.js";
import { consoleMessages } from "./i18n/console.js";

describe("the attestation of permission", () => {
  it("keeps its version number until the wording changes", () => {
    const digest = createHash("sha256").update(`${consoleMessages.en.mail.attest}\n${consoleMessages.fr.mail.attest}`).digest("hex").slice(0, 12);
    // When this fails, the wording changed: raise ATTESTATION_VERSION, then put the new digest here with the new version.
    expect({ version: ATTESTATION_VERSION, digest }).toEqual({ version: 1, digest: "4f75df110d57" });
  });
});
