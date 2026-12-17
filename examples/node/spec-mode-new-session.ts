/**
 * Spec mode: approve and hand off implementation to a new session.
 *
 * Approving the spec with `ProceedNewSessionHigh` moves implementation into a
 * fresh session; see spec-mode-same-session.ts for the in-place variant. The
 * planning turn then ends with the reason `spec_handoff`, which the example
 * reads from `session.onNotification()` to show that the handoff happened.
 * The implementation streams on the same handle, and its session id is not
 * exposed.
 *
 * Usage:
 *   npx tsx examples/node/spec-mode-new-session.ts
 */

import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  AgentTurnCompletionReason,
  type ClientPermissionHandler,
  DroidInteractionMode,
  DroidMessageType,
  ReasoningEffort,
  SessionNotificationType,
  type ToolConfirmationDetails,
  ToolConfirmationOutcome,
  ToolConfirmationType,
  createSession,
} from '@factory/droid-sdk/node';

// Resolve symlinks (for example /var -> /private/var on macOS) so the path in
// the prompt is the same path that the permission request reports.
const tempDir = await realpath(
  await mkdtemp(join(tmpdir(), 'droid-sdk-spec-'))
);
const outputPath = join(tempDir, 'hello.txt');

/** True when a tool call only writes the file that the prompt asks for. */
function writesOnlyOutputFile(details: ToolConfirmationDetails): boolean {
  switch (details.type) {
    case ToolConfirmationType.Create:
    case ToolConfirmationType.Edit:
      return details.filePath === outputPath;
    case ToolConfirmationType.ApplyPatch:
      return (
        details.files !== undefined &&
        details.files.length > 0 &&
        details.files.every(
          (file) =>
            file.filePath === outputPath &&
            file.operation !== 'delete' &&
            file.moveTo === undefined
        )
      );
    default:
      return false;
  }
}

let handedOff = false;

const handlePermissionRequest: ClientPermissionHandler = ({
  toolUses,
  options,
}) => {
  // A Script request batches tool calls; see permission-handler.ts.
  const confirmations = toolUses.flatMap((toolUse) =>
    toolUse.details.type === ToolConfirmationType.Script
      ? toolUse.details.calls.map((call) => call.confirmation)
      : [toolUse.details]
  );
  const exitsSpecMode =
    confirmations.length === 1 &&
    confirmations[0]?.type === ToolConfirmationType.ExitSpecMode;

  // Approve the plan into a new session, approve the write to outputPath, and
  // cancel everything else.
  const outcome = exitsSpecMode
    ? ToolConfirmationOutcome.ProceedNewSessionHigh
    : confirmations.length > 0 && confirmations.every(writesOnlyOutputFile)
      ? ToolConfirmationOutcome.ProceedOnce
      : ToolConfirmationOutcome.Cancel;
  if (!options.some((option) => option.value === outcome)) {
    throw new Error(`Outcome not offered: ${outcome}`);
  }
  return outcome;
};

try {
  const session = await createSession({
    cwd: tempDir,
    interactionMode: DroidInteractionMode.Spec,
    specModeReasoningEffort: ReasoningEffort.High,
    permissionHandler: handlePermissionRequest,
  });

  const unsubscribe = session.onNotification((notification) => {
    if (
      notification.type === SessionNotificationType.AGENT_TURN_COMPLETED &&
      notification.reason === AgentTurnCompletionReason.SpecHandoff
    ) {
      handedOff = true;
    }
  });

  try {
    // The handler cancels shell commands, so the prompt asks for a file tool.
    for await (const message of session.stream(
      `Plan then create ${outputPath} containing "Hello from Droid". ` +
        'Write it with a file editing tool, not a shell command.'
    )) {
      if (message.type === DroidMessageType.Result && !message.success) {
        throw new Error(
          message.error?.message ?? `Turn ended: ${message.subtype}`
        );
      }
    }
  } finally {
    unsubscribe();
    await session.close();
  }

  console.log(`planning session: ${session.id}`);
  console.log(`handed off:       ${handedOff}`);
  console.log(await readFile(outputPath, 'utf8'));
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

if (!handedOff) {
  throw new Error(
    'Spec approval with ProceedNewSessionHigh did not hand off to a new session.'
  );
}
