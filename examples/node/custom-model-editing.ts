/**
 * Read your custom models (BYOK) with an edit revision, or rename one.
 *
 * `customModels.list()` is for display. An editor reads
 * `listWithRevision()` instead: each entry carries its `rawIndex`, the
 * editable configuration without secrets, and which secrets were redacted.
 * `upsert()` writes back against that revision, keeps the redacted secrets,
 * and fails if the settings changed in between.
 *
 * Without arguments the example only reads. With arguments it renames one
 * model in your Droid settings.
 *
 * Set DROID_DAEMON_URL and FACTORY_API_KEY for an existing daemon.
 * Read only: npx tsx examples/node/custom-model-editing.ts
 * Rename:    npx tsx examples/node/custom-model-editing.ts <raw-index> <display-name>
 */

import { connectToDaemon } from '@factory/droid-sdk';

const url = process.env.DROID_DAEMON_URL;
const apiKey = process.env.FACTORY_API_KEY;
if (!url || !apiKey) {
  throw new Error('Set DROID_DAEMON_URL and FACTORY_API_KEY.');
}

const [rawIndexText, displayName] = process.argv.slice(2);
const rawIndex = rawIndexText === undefined ? undefined : Number(rawIndexText);
if (
  rawIndex !== undefined &&
  (!Number.isInteger(rawIndex) || rawIndex < 0 || displayName === undefined)
) {
  throw new Error(
    'Pass a non-negative raw index and a display name to rename.'
  );
}

const droid = await connectToDaemon({ url, auth: { apiKey } });
try {
  const snapshot = await droid.customModels.listWithRevision();
  console.log(`Found ${snapshot.models.length} personal custom models.`);
  for (const model of snapshot.models) {
    const name = model.editableConfig?.displayName ?? model.model;
    console.log(`  [${model.rawIndex}] ${name} (${model.provider})`);
  }

  if (rawIndex !== undefined) {
    const model = snapshot.models.find((entry) => entry.rawIndex === rawIndex);
    if (!snapshot.revision || !model?.editableConfig) {
      throw new Error(
        'Model is missing or the daemon does not support full editing.'
      );
    }
    await droid.customModels.upsert({
      rawIndex: model.rawIndex,
      expectedModel: model.model,
      expectedRevision: snapshot.revision,
      model: model.model,
      provider: model.provider,
      configuration: { ...model.editableConfig, displayName },
      preservedSecrets: model.redactedSecrets,
    });
    console.log(
      'Model renamed. Reload the snapshot before the next edit or delete.'
    );
  }
} finally {
  droid.disconnect();
}
