/**
 * Non-blocking (async) AskUser example.
 *
 * In a workstream the orchestrator can ask its questions without waiting for
 * the answers: its turn goes on, and the answers reach it whenever they are
 * given. `nonBlockingAskUserHandler` receives each such set of questions and
 * keeps it. `respond` sends the answers and resolves once the session's
 * transcript has recorded them, so an answer is known to be kept only after
 * `respond` resolves. Registering the handler is what tells Droid this client
 * holds such sets: without it every question is a blocking (sync) AskUser,
 * answered by `askUserHandler` (see ask-user-elicitation.ts).
 *
 * Recorded answers start a turn of their own in the daemon, one this script
 * did not ask for. The script ends there instead of sending another prompt.
 *
 * Set DROID_DAEMON_URL and FACTORY_API_KEY for an existing daemon whose account
 * has access to workstreams.
 * Usage: npx tsx examples/node/non-blocking-ask-user.ts [cwd]
 */

import {
  AutonomyLevel,
  DroidMessageType,
  connectToDaemon,
  type NonBlockingAskUserRequest,
} from '@factory/droid-sdk';

const url = process.env.DROID_DAEMON_URL;
const apiKey = process.env.FACTORY_API_KEY;
if (!url || !apiKey) {
  throw new Error('Set DROID_DAEMON_URL and FACTORY_API_KEY.');
}
const [cwd = process.cwd()] = process.argv.slice(2);

// A real integration shows each set to a person and keeps it until they
// answer. A set comes back under the same `toolCallId`, as a new request,
// when it is asked again after the connection was lost.
const held: NonBlockingAskUserRequest[] = [];

const droid = await connectToDaemon({
  url,
  auth: { apiKey },
  nonBlockingAskUserHandler(request) {
    held.push(request);
    for (const question of request.questions) {
      console.log(`\n[asked, non-blocking] ${question.question}`);
    }
  },
});
try {
  const orchestrator = await droid.unstable.workstreams.start({
    cwd,
    title: 'Non-blocking AskUser example',
    autonomyLevel: AutonomyLevel.High,
  });
  try {
    for await (const msg of orchestrator.stream(
      'Use the AskUser tool once to ask me which color I prefer. Then, without waiting for my answer, list three questions you would ask next.'
    )) {
      if (msg.type === DroidMessageType.Assistant) {
        process.stdout.write(msg.text);
      } else if (msg.type === DroidMessageType.Result && !msg.success) {
        throw new Error(msg.error?.message ?? `Turn ended: ${msg.subtype}`);
      }
    }
    process.stdout.write('\n');

    // The turn has ended and the questions are still open. Answer each set
    // with its first options; `{ cancelled: true, answers: [] }` would dismiss
    // it as the person skipping it, which does not stop the agent.
    for (const request of held) {
      // Aborted: the transcript already recorded the set, or it can no
      // longer be answered through this request.
      if (request.signal.aborted) continue;
      await request.respond({
        answers: request.questions.map((question) => ({
          index: question.index,
          question: question.question,
          answer: question.options[0] ?? 'no preference',
        })),
      });
      console.log(`[recorded] ${request.toolCallId}`);
    }
  } finally {
    // Closing ends the workstream in the daemon, and with it the turn the
    // recorded answers started.
    await orchestrator.close();
  }
} finally {
  droid.disconnect();
}
