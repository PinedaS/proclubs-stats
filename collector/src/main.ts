// Punto de entrada: arma las dependencias reales y define el código de salida.
// Recorre todos los clubes configurados; la falla de uno NO impide capturar los
// demás, pero el proceso sale con código 1 para que GitHub Actions lo marque.
import { appendFileSync } from 'node:fs';
import { collectClubs, type Logger } from './collect.ts';
import { loadConfig } from './config.ts';
import { EaMatchSource } from './ea-source.ts';
import { SupabaseStatsRepository, createServiceClient } from './repository.ts';

const log: Logger = {
  info: (msg) => console.log(`[${new Date().toISOString()}] ${msg}`),
  error: (msg) => console.error(`[${new Date().toISOString()}] ERROR ${msg}`),
};

try {
  const config = loadConfig();
  const repo = new SupabaseStatsRepository(createServiceClient(config.supabaseUrl, config.supabaseServiceRoleKey));
  const source = new EaMatchSource(config.platform);

  const onWindowGap = () => {
    const output = process.env.GITHUB_OUTPUT;
    if (output) appendFileSync(output, 'window-gap=true\n');
  };
  if (!(await collectClubs({ config, source, repo, log, onWindowGap }))) process.exitCode = 1;
} catch (err) {
  log.error(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
  process.exitCode = 1;
}
