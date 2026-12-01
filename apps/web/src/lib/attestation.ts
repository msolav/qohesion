// SPDX-FileCopyrightText: 2026 Qohesion contributors
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * The statement an organizer confirms before the first message goes to the people on the roll ("I confirm that I have
 * permission to contact these people about this poll"). Each confirmation is written to the history of the poll with the
 * number of the wording, so that it can be shown later what was confirmed. Raise the number when the wording changes: the test
 * beside this file fails until it is raised.
 */
export const ATTESTATION_VERSION = 1;
