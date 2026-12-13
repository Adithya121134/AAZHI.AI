import pg from 'pg';
const { Client } = pg;

async function test(port, user, password, database) {
  process.stdout.write(`Testing port=${port}, user=${user}, db=${database}... `);
  const client = new Client({
    host: '127.0.0.1',
    port,
    user,
    password,
    database,
    connectionTimeoutMillis: 1500,
  });

  try {
    await client.connect();
    const ver = await client.query('SELECT version()');
    console.log(`[CONNECTED] ${ver.rows[0].version.split('\n')[0]}`);

    const extRes = await client.query("SELECT * FROM pg_available_extensions WHERE name = 'postgis'");
    if (extRes.rows.length > 0) {
      console.log(`  [POSTGIS EXTENSION AVAILABLE]:`, extRes.rows[0]);
      const activeRes = await client.query("SELECT extversion FROM pg_extension WHERE extname = 'postgis'");
      if (activeRes.rows.length > 0) {
        console.log(`  [POSTGIS INSTALLED & ACTIVE]: version ${activeRes.rows[0].extversion}`);
      } else {
        console.log(`  [POSTGIS AVAILABLE BUT NOT CREATED IN DATABASE]`);
      }
    } else {
      console.log(`  [POSTGIS EXTENSION NOT INSTALLED IN POSTGRESQL ENGINE]`);
    }
    await client.end();
    return true;
  } catch (err) {
    console.log(`[FAILED: ${err.message}]`);
    return false;
  }
}

async function run() {
  const ports = [3000, 5432];
  const users = ['postgres', 'aazhi_admin'];
  const passwords = ['postgres', 'password', 'root', 'admin', 'Password123!', ''];
  const dbs = ['postgres', 'aazhi_marine'];

  for (const port of ports) {
    for (const user of users) {
      for (const pwd of passwords) {
        for (const db of dbs) {
          const ok = await test(port, user, pwd, db);
          if (ok) return;
        }
      }
    }
  }
  console.log('\nAll native PostgreSQL probe combinations failed or were rejected.');
}

run();
