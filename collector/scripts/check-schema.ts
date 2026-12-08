import { createServiceClient, readSchemaFeatures } from '../src/repository.ts';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Esquema: faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

try {
  const features = await readSchemaFeatures(createServiceClient(url, key));
  for (const [name, enabled] of Object.entries(features)) {
    console.log(`Esquema: ${name} ${enabled ? 'disponible' : 'no disponible'}.`);
  }
  if (Object.values(features).includes(false)) process.exitCode = 1;
} catch (error) {
  console.error(`Esquema: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
