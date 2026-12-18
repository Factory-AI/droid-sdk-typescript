/**
 * Spec mode: approve and implement in the same session.
 *
 * Approving the spec with `ProceedOnce` keeps implementation in the session
 * that planned it. The example prints its session id and reports that no
 * handoff occurred, which is what distinguishes its output from
 * spec-mode-new-session.ts. A handoff would end the planning turn with the
 * reason `spec_handoff`, which the example reads from
 * `session.onNotification()`.
 *
 * Usage:
 *   npx tsx examples/node/spec-mode-same-session.ts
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
const outputPath = join(tempDir, 'hello.md');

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
  // ProceedOnce on the plan keeps implementation in this session. Approve the
  // plan and the write to outputPath. Cancel everything else.
  const expected =
    confirmations.length > 0 &&
    confirmations.every(
      (details) =>
        details.type === ToolConfirmationType.ExitSpecMode ||
        writesOnlyOutputFile(details)
    );
  const outcome = expected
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
      `Plan then create ${outputPath}, a short Markdown note titled "Hello from Droid". ` +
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

if (handedOff) {
  throw new Error(
    'Spec approval with ProceedOnce handed off to a new session.'
  );
}
