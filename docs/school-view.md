# School view: plan

Status: **proposal, nothing built yet.** Prices, limits and laws were read on December 27, 2026, at the links in [Sources](#sources). This is an engineer's reading of the law, not legal advice.

A _fiscal general_ covers every mesa a party has in one school. Today this app serves one fiscal at one mesa, and nothing leaves the phone. This plan adds a screen with all the mesas of a school: turnout during the day, and how each mesa's count is going after 18:00.

## Summary

**Recommended design.** Each mesa that opts in sends its _totals_, never order numbers. A Cloudflare Worker passes them to one Durable Object per school, and the fiscal general sees them live. There are no accounts: the fiscal general shares a school code and confirms each mesa that joins. The first release needs no server at all.

**Cost.** Hosting cost doesn't decide this. One school uses about 970 requests on election day, so the free tier holds about 100 schools. A party in every school of the country would pay about USD 10 that month on Cloudflare.

**What does decide it:**

1. **The free tier fails hard.** Past 100,000 requests a day, the API answers with errors until 21:00 Buenos Aires time (00:00 UTC). Use the USD 5 paid plan in any month with a real election.
2. **Results have a legal clock.** Publishing polls or projections of the result is banned until 21:00 nationally, and until **23:00** under Santa Fe's new electoral code. The school view shows no projections and has no public page.
3. **Our own results are only news from 18:00 to 21:00.** In October 2025 the official count had over 90% of mesas by 21:15. The lasting value is inside the school: which mesa is late, and which one has ballots that don't match its voters while that can still be fixed.
4. **Running a server makes you responsible for the data.** Today there is none to be responsible for.

### Decisions for you

| #   | Decision                                    | My pick                                                                                                                                     |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Backend                                     | Cloudflare Worker with one Durable Object per school. Runner-up: a Go server on a small São Paulo VPS, if you'd rather own the whole stack. |
| 2   | Start with the version that has no server?  | Yes. It is useful alone, tests whether fiscales generales want the screen, and stays as the fallback when the network fails.                |
| 3   | How much of the count to send               | The stage of each mesa, then the totals of the signed certificate. No running tally ballot by ballot.                                       |
| 4   | Who can use it before a lawyer has answered | Only people you know, as a pilot. Open it to everyone after the [three legal questions](#questions-for-a-lawyer) are answered.              |

## How the day runs

| Time          | Fiscal de mesa                              | Fiscal general                                                       | What the app has to do                                                 |
| ------------- | ------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Before 08:00  | Finds the mesa, sets number and electors    | Creates the school, shares the code, sees who hasn't arrived         | Work with a code that was pasted, typed or read aloud                  |
| 08:00 - 18:00 | Records each voter                          | Walks between mesas, covers the ones without a fiscal, passes totals | Send totals when there is signal, and accept totals entered by hand    |
| Shift change  | Passes the _código de relevo_               | Needs the mesa to keep reporting                                     | Move the reporting to the new phone, never count a mesa twice          |
| 18:00         | Checks voters against ballots               | Wants to know first about any mesa that doesn't match                | Show the difference at once                                            |
| 18:00 - 21:00 | Watches the count, asks for the certificate | Goes where there is trouble, collects certificates                   | Stay out of the way during the count, then take the certificate totals |
| After         | Goes home                                   | Compares certificates with the published results                     | Export, then delete                                                    |

Facts that shape the design:

- Nationally there were 109,046 mesas in 17,530 places in October 2025, about 6 mesas per school. Santa Fe had 8,473 in 1,458.
- A national fiscal general can act at a mesa next to the party's fiscal (Código Electoral Nacional, art. 56). Santa Fe allows one fiscal general per school, and not together with the party's fiscal at the same mesa (Ley 14.478, arts. 69 and 71).
- Parties are short of fiscales, so many mesas will have nobody using the app. The fiscal general must be able to fill in a mesa alone. With the single paper ballot, the number on the next stub minus the replaced ballots gives the turnout in a few seconds.
- **A level above the school** needs no new server feature. A coordinator can keep several schools' viewing links in one list, and the phone adds them up. The server never learns that those schools belong together.

## Release 1: a school board with no server

The app already writes a WhatsApp summary: `Mesa 1234 / Votaron 214 de 350 electores / Actualizado a las 14:02`. The fiscal general copies the messages of the group, pastes them all at once, and gets the board. Mesas without a fiscal are typed in.

This keeps "nothing leaves the phone" true. It costs nothing, works on Netlify today, and changes nothing legally. If fiscales generales don't use it, the rest of this plan isn't worth building.

It isn't live and it costs the fiscal general a copy and paste each time. That is what the server adds.

## The live version

### What leaves the phone

```json
{
  "seq": 41,
  "electors": 350,
  "voted": 214,
  "ageSeconds": 12,
  "stage": "voting"
}
```

- **Never sent:** order numbers, the time of each vote, removed entries, names, party, location.
- **Off by default.** The fiscal turns it on per mesa, and sees these exact values before the first send. A label stays on screen while sharing is on, and one tap stops it and deletes that mesa's data from the server.
- **At most one send every 5 minutes,** and only when something changed. Sending per voter would also reveal when each person voted.

### Joining and trust

| Secret              | Who has it            | What it allows                                       | Form                                       |
| ------------------- | --------------------- | ---------------------------------------------------- | ------------------------------------------ |
| School code         | The school's fiscales | Ask to join. Nothing else.                           | 12 characters, `K7QM3X-PD9TRA`, or a QR    |
| Administration link | The fiscal general    | Confirm, edit and remove mesas, change codes, delete | 128 random bits, after the `#` of the link |
| Viewing link        | Whoever they choose   | Read only                                            | Same                                       |
| Mesa key            | The mesa's phone      | Report for that one mesa                             | Never shown                                |

- **No accounts.** An account would tie a person to a party's school. Party affiliation is sensitive data under Ley 25.326, as the data protection agency's electoral guide says.
- **Joining isn't being trusted.** A new mesa appears as "sin confirmar" and stays out of the school's total until the fiscal general confirms it. "Confirmar todas" covers the morning rush.
- **A wrong or malicious mesa** can only change its own row. The fiscal general removes it, and changes the school code if it leaked.
- **Two phones on one mesa** are never added together. The last one that joined or received the relevo counts. If the other keeps sending a different number, the board shows both and the fiscal general picks.
- **A relevo carries the mesa key** in a new optional field of the código, which older versions ignore. That code already holds the order numbers, which are more sensitive than the key.
- **The server doesn't ask for a party,** and the school's name field asks people not to write one.
- **On an iPhone, the link isn't enough.** A link from WhatsApp opens in Safari, which doesn't share storage with the installed app. So joining also works by pasting or typing the code inside the app.

### Offline and conflicts

The app keeps counting with no signal, as today. The server is a mirror and never writes to the count.

- **Each report is the whole state,** not a change. If ten reports are lost, the eleventh fixes everything. There is no queue, only "the latest state has or hasn't arrived".
- **Order and repeats:** `seq` grows on the phone with each report. The server keeps the highest, ignores older ones, and answers a repeat with success. That makes every retry safe.
- **Retries:** after 30 seconds, doubling up to 5 minutes, with a random part. Also when the phone gets signal or the app comes back on screen.
- **Clocks:** the phone sends how old the number is, not what time it is. The server subtracts that from its own clock, so a phone with the wrong time does no harm.
- **Closed apps can't send.** Browsers don't let a closed page work in the background on every phone. Every row therefore shows its age ("hace 12 min") and turns grey after 30 minutes. Old data must never look live.
- **Nueva jornada** ends the sharing. Otherwise the next election would write over this one.

### After 18:00

| Stage       | The mesa sends                                                        | The board shows                                 |
| ----------- | --------------------------------------------------------------------- | ----------------------------------------------- |
| `voting`    | Voters so far                                                         | Turnout                                         |
| `closed`    | Final voters, from the padrón                                         | "Cerrada", and any gap with the app's own count |
| `urn`       | Ballots in the urn                                                    | The difference. At 5 or more, a red alert       |
| `counting`  | Nothing else                                                          | "Contando", since when                          |
| `certified` | Totals per category and list, blank, null, _recurridos_, _impugnados_ | Totals, and a warning if they don't add up      |

- **The urn check matters most.** The law annuls a mesa when voters and ballots differ by five or more (art. 114). The board points the fiscal general to that mesa while everyone is still there. It is the closing check proposed earlier for one mesa. It should be built first as an offline feature, and the school view then shares its result.
- **No ballot-by-ballot tally.** During the count the fiscal's job is to watch ballots, not a phone. Partial numbers from a half-read urn are also the closest thing here to a projection.
- **Progress still shows:** "5 de 9 mesas certificadas", with the sum of those mesas. The app never estimates the missing ones.
- **Corrections** are a new report with a higher `seq`. The board marks the row as corrected, with the time.
- **Sums:** the official manual only requires voters to match ballots. The check that all votes add up to the ballots is ours, so it warns and never blocks.
- **Before 18:00** the count is locked, except in practice mode, because the law forbids starting the count earlier (art. 101).
- **Always unofficial:** a fixed line says "Datos cargados por fiscales. No son resultados oficiales.", and every shared text carries it with the number of mesas and the time.
- **Sharing votes is locked** until the legal hour of that election. Turnout and stages can be shared at any time.

**Lists and categories** change with every election, so each one is a data file in this repo, checked against the official ballot:

```json
{
  "id": "santa-fe-2027-general",
  "date": "2027-06-13",
  "resultsAfter": "23:00",
  "categories": [
    { "id": "gobernador", "lists": [{ "id": "501", "name": "…" }] }
  ]
}
```

One form covers the single ballot and party ballots, because only the certificate's totals are entered. The national reform of December 2026 adds a "lista completa" box, but that changes how a vote is marked, not the totals. Local categories differ in every town, so the first version only covers provincial and national ones. The form always has every list, so it doesn't show which party the fiscal is from.

**No photo of the certificate.** It has names and signatures of private people. WhatsApp already carries it, so the board only gets a "foto recibida" tick.

## The law

| Rule                                                                                                                                                  | Effect on the design                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| National code, art. 71 h: no publishing polls or projections of the result until **3 hours** after closing. Art. 128 bis fines any person or company. | No projections, no public page, votes can't be shared before 21:00                 |
| Santa Fe, Ley 14.478, art. 151: the same kind of ban, until **5 hours** after closing                                                                 | The hour is set per election: 23:00 there. I didn't find the fine for breaking it. |
| National code, art. 102: fiscales who ask get a signed certificate                                                                                    | Mesa totals are something the party already has, legally and in writing            |
| Ley 25.326 and the agency's electoral guide (Res. 86/2019): political opinions are sensitive data, and a personal database must be registered         | No accounts, names or party. No IP addresses in our logs. Automatic deletion.      |
| 2027 budget law, passed in December: data protection fines will range from ARS 100,000 to ARS 20,000 million                                          | Raises the price of a mistake. I couldn't confirm that it is in force yet.         |

My reading: totals of counted mesas, seen only by the party's own people, are neither a poll nor a projection, and a private view isn't publishing. I found no ruling or agency opinion that says so. A partial sum posted publicly before the hour is a real risk.

### Questions for a lawyer

1. Does showing the sum of some counted mesas to a party's coordinators before the legal hour count as "difundir"?
2. With no names or accounts, but with IP addresses passing through the host, must the database be registered, and who is responsible: whoever runs the app, or each party?
3. Is an automatic deletion after 15 days, plus a short privacy notice, enough?

## Architecture

```text
 mesa phone ── PUT report ──▶ Worker (/api/*) ──▶ Durable Object, one per school
                                                    ├─ SQLite: school, mesas, reporters
 fiscal general ◀── WebSocket, live board ──────────┘   deletes itself 15 days after the election
 the app itself ◀── static files, free and unlimited, never touch the Worker
```

**Why one Durable Object per school:** a school is the natural unit. All its writes go through one place in order, so there are no races to design around. One school's trouble can't reach another, and deleting a school is one call. It also fits the static hosting from #17: the same repo, deploy and address, and no CORS.

**Compared designs**

| Option                              | For                                                                         | Against                                                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Worker + Durable Objects** (pick) | No servers to patch, costs nothing between elections, live updates included | TypeScript, not Go. Tied to Cloudflare. Durable Objects don't run in South America, so they land in the eastern US. |
| Worker + D1                         | Plain SQL over all schools                                                  | One shared database for everyone, and live updates need Durable Objects or polling anyway                           |
| Go + SQLite on a small VPS          | Go, Docker, Terraform. Easy to move and to debug.                           | One machine that must not fail on one particular Sunday. Patches, TLS, backups and alerts all year.                 |
| Go container on Fly.io              | Go, and less to run than a VPS                                              | Still one machine with one disk                                                                                     |
| Go on AWS Lambda + DynamoDB         | Go, runs in São Paulo, no servers                                           | The most parts to set up. Live updates need API Gateway WebSockets, or polling.                                     |
| Supabase                            | Quick to start                                                              | The free project pauses after a week without use, and Pro is USD 25 a month                                         |

Cloud Run is left out because it has no disk of its own, so it would need a separate paid database.

**The way out:** the API is plain HTTP and JSON, and its tests run against any address. A Go server that passes the same tests can replace the Worker without touching the app.

### API

| Call                                  | Key           | Notes                                                             |
| ------------------------------------- | ------------- | ----------------------------------------------------------------- |
| `POST /api/v1/schools`                | none          | Returns the code and both links. Limited per address.             |
| `POST /api/v1/schools/:id/mesas`      | school code   | Returns the mesa key. Waits for confirmation.                     |
| `PUT /api/v1/schools/:id/mesas/:n`    | mesa key      | The report. The answer includes how long to wait before the next. |
| `DELETE /api/v1/schools/:id/mesas/:n` | mesa or admin | Stop sharing, or remove a mesa                                    |
| `PATCH /api/v1/schools/:id`           | admin         | Confirm mesas, enter totals by hand, change codes                 |
| `GET /api/v1/schools/:id`             | viewing       | Snapshot, also used when WebSockets are blocked                   |
| `GET /api/v1/schools/:id/live`        | viewing       | WebSocket. The key travels in a header, not in the address.       |
| `DELETE /api/v1/schools/:id`          | admin         | Deletes everything now                                            |

**The answer that says how long to wait** lets the server slow every phone down during a peak, without a new version of the app.

**Data:** `school` (one row, hashed keys, date, deletion alarm), `mesa` (number, confirmed, active reporter) and `reporter` (hashed key, `seq`, latest state, a short series for the chart). Each report writes **one row**, because rows written have their own free limit of 100,000 a day.

### Security and abuse

- Keys are stored hashed. They never go in an address, because addresses end up in logs. In links they come after the `#`, which browsers don't send.
- Limits per school: 60 mesas, 4 phones per mesa, 8 KB per report, one report per phone every 20 seconds.
- **No strict limit per IP address on reports.** Phones on one mobile network can share an address, so it could block a whole school. Reports are limited by mesa key, and only creating schools is limited by address.
- **Anyone can use up the free tier.** 100 requests a second finish the day's 100,000 in 17 minutes. The free firewall allows one rate rule, and it needs the custom domain. On the paid plan the same attack for 13 hours costs about USD 2 at most.
- Set Cloudflare's spending limits, but high (for example USD 25 for Workers and 25 for Durable Objects). Reaching the limit switches the API off, which on election day is worse than the bill.

### Watching it run

Count reports accepted and refused by reason, schools active, open sockets, errors and response time. Turn off Cloudflare's automatic request logs (`invocation_logs: false`), because they record headers, which can include the client's address. An outside check calls `/api/health` every minute on election days.

## Cost

### Load

| Assumption                  | Value                         | Where it comes from                                                                |
| --------------------------- | ----------------------------- | ---------------------------------------------------------------------------------- |
| Mesas per school            | 6.2                           | 109,046 / 17,530, October 2025                                                     |
| Hours of voting             | 10                            | 08:00 to 18:00                                                                     |
| Reports per mesa            | 130, plus 10% for retries     | One every 5 minutes, plus 10 for joining, closing and corrections. An upper bound. |
| People watching each school | 2, reconnecting 40 times each | My estimate                                                                        |
| Work per request            | 3 ms of CPU, 20 ms active     | My estimate, to be measured                                                        |

| One election day    | Mesas   | Requests   | Free tier used |
| ------------------- | ------- | ---------- | -------------- |
| 1 school            | 7       | 1,100      | 1%             |
| 10 schools          | 62      | 9,700      | 10%            |
| 100 schools         | 622     | 97,000     | 97%            |
| Santa Fe, one party | 8,473   | 1,330,000  | 13 times over  |
| National, one party | 109,046 | 17,000,000 | 170 times over |

**The peak after 18:00 is small.** If every mesa in the country closed within the same 10 minutes, that is 180 requests a second. In one single minute, 1,800. Each school only sees its own 6 mesas.

**The clock helps:** Cloudflare's day ends at 21:00 in Buenos Aires, so late results use the next day's allowance.

### What moves the cost

| Choice                                             | Requests per school | Schools in the free tier |
| -------------------------------------------------- | ------------------- | ------------------------ |
| Every 10 minutes, live board                       | 560                 | 178                      |
| **Every 5 minutes, live board** (pick)             | 970                 | 103                      |
| One request per voter, live board                  | 1,780               | 56                       |
| Every 5 minutes, board asks every 30 s for 4 hours | 1,850               | 54                       |
| Every minute, live board                           | 4,250               | 23                       |

**One mistake costs real money.** An open WebSocket must let the Durable Object sleep between messages (Cloudflare calls it hibernation). Without that, a national party would pay about USD 1,200 for a 12-hour day, and the free tier would hold two schools. A test has to cover it.

### Price

USD, before the taxes that Argentine cards add. "National" is one party in all 17,530 schools, for one election day in the month.

| Option                         | Idle month            | 1 school | Santa Fe | National | When it passes the limit                        |
| ------------------------------ | --------------------- | -------- | -------- | -------- | ----------------------------------------------- |
| Cloudflare free                | 0                     | 0        | -        | -        | Errors until 21:00. The app itself still loads. |
| **Cloudflare paid**            | 0 (cancel) or 5       | 5        | 5.15     | 10       | Bills on, up to the spending limit              |
| Lightsail VPS, São Paulo, 1 GB | 7, or 3 for two weeks | 7        | 7        | 7 to 12  | Slows down or falls over                        |
| Fly.io, 256 MB (US price)      | 2.35                  | 2.35     | 2.35     | about 10 | Slows down or falls over                        |
| Lambda + DynamoDB, São Paulo   | 0                     | 0        | 2.30     | 30       | Bills on                                        |
| Supabase Pro                   | 25                    | 25       | 25+      | 375+     | Bills on                                        |

- Lambda is priced with a board that asks every 30 seconds, because its WebSockets are a separate product. The same board on Cloudflare costs 18 at national scale.
- Supabase's national figure is the 35,000 open connections, at USD 10 per 1,000.
- The VPS and Fly.io sizes for national scale are estimates. A load test would have to confirm them.
- Hetzner is cheap too (from EUR 5.99), but its small servers showed as unavailable, and they are in Europe.

**In short:** below 100 schools everything is nearly free, and at national scale the options differ by about USD 20. Choose by who gets up to fix it on a Sunday. With Cloudflare or AWS there is no machine to fix. With a VPS it is you, but in Go and with tools you know.

**Suggested spending:** free for development and rehearsals, then USD 5 in each month with a real election. For 2027 that is about USD 15.

## Testing and rehearsals

- **Rules:** random order, repeats, losses and wrong clocks must end in the same board as sending everything once.
- **API:** the same tests against the Worker, and later against any replacement.
- **Two phones:** relevo in the middle of the day, both reporting, one removed.
- **Load:** 100 schools for one hour, then everyone closing in the same minute. Also proves that sleeping works, by reading the billed time.
- **Real phones:** iPhone and Android, installed and in the browser, with flight mode.
- **Practice mode:** an invented school with a full day in ten minutes. Fiscales can train with it, and it never mixes with real data.
- **No deploys to production** in the 48 hours before an election.
- **If the server fails on the day,** the board goes back to pasted summaries, with the numbers it already had.

## Delivery

Each step is one or more small PRs, and each one is useful or measurable alone.

| Step | What                                                      | Server | What it proves                                  | Aim                                 |
| ---- | --------------------------------------------------------- | ------ | ----------------------------------------------- | ----------------------------------- |
| 1    | School board from pasted summaries and typed totals       | no     | A fiscal general wants this screen              | February                            |
| 2    | Closing check for one mesa: padrón, app, urn              | no     | It finds real differences                       | February                            |
| 3    | API, school code, confirmation, deletion, limits. Hidden. | yes    | Rules, cost per school, sleeping sockets        | March                               |
| 4    | Mesas share turnout, live board, privacy notice           | yes    | Fiscales turn it on, and it survives bad signal | April 18, Santa Fe PASO, one school |
| 5    | Stages after 18:00 and the urn alert                      | yes    | It changes where the fiscal general goes        | June 13, Santa Fe general           |
| 6    | Certificate totals, with one file per election            | yes    | Totals match the published ones                 | October 24, national                |

Steps 3 to 6 need the app on Cloudflare first (see #17). The Netlify copy doesn't show the option.

### When to stop

- **After step 1:** fiscales generales keep using plain WhatsApp.
- **After step 4:** fewer than half of the school's mesas report at least once an hour.
- **Before step 6:** parties already have their own app for results, and the official count arrives by 21:00. Build it only if a fiscal general who used step 5 asks for it.

## Not in this plan

- Live sync between two phones of one mesa.
- Lists of who hasn't voted, for anyone but the fiscal at the mesa.
- A public results page, projections, seats or winners.
- Party accounts, or a national dashboard.

## Sources

**Law and procedure**

- [Código Electoral Nacional](https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/19442/texact.htm): arts. 56, 71, 101 and 102
- [Ley 27.781](https://www.boletinoficial.gob.ar/detalleAviso/primera/315713/20241018?busqueda=1): art. 114, five ballots
- [Ley 25.610](https://www.argentina.gob.ar/normativa/nacional/norma-75736/texto): origin of art. 71 h and the fine in art. 128 bis
- [Santa Fe, Ley 14.478](https://www.santafe.gob.ar/ms/tribunalelectoral/wp-content/uploads/sites/84/2026/09/Texto-Original-Ley-N°-14478.pdf): arts. 69, 71, 95 and 151, original text
- [Ley 25.326](https://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/64790/texact.htm) and the [electoral guide, Res. 86/2019](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-86-2019-323901/texto)
- [New data protection fines, Marval](https://www.marval.com/Publicacion/ley-de-proteccion-de-datos-personales-aumentan-las-multas-17794)
- [Manual for fiscales 2025](https://www.argentina.gob.ar/sites/default/files/manual_fiscales_2025_web.pdf) and [for mesa authorities 2025](<https://www.electoral.gob.ar/nuevo/paginas/pdf/Manual%20AM%202025%20(1%20categ%20-DN-).pdf>)
- [Mesas and places, October 2025](https://www.argentina.gob.ar/noticias/elecciones-legislativas-2025-el-proceso-electoral-en-numeros) and [Santa Fe 2025](https://www.santafe.gov.ar/tribunalelectoral/wp-content/uploads/2025/04/DatosElectorales2025.pdf)
- First official results in 2025: [90.5% at 21:15, Tiempo Argentino](https://www.tiempoar.com.ar/ta_article/elecciones-legislativas-2025-minuto/), [97.42% just after 21:00, La Nación](https://www.lanacion.com.ar/politica/que-se-sabe-de-los-resultados-de-las-elecciones-argentina-2025-nid26102025/)
- [Santa Fe 2027 calendar](https://www.santafe.gob.ar/ms/tribunalelectoral/cronograma-electoral-2027/)

**Prices and limits**

- Cloudflare: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [limits](https://developers.cloudflare.com/workers/platform/limits/), [static files past the limit](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [spending limits](https://developers.cloudflare.com/billing/manage/spend-management/), [locations](https://developers.cloudflare.com/durable-objects/reference/data-location/), [rate rules](https://developers.cloudflare.com/waf/rate-limiting-rules/), [logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)
- AWS: [Lightsail](https://aws.amazon.com/lightsail/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [DynamoDB](https://aws.amazon.com/dynamodb/pricing/on-demand/). São Paulo unit prices come from AWS's public price list files.
- [Fly.io](https://docs.fly.io/about/pricing), [Supabase](https://supabase.com/pricing), [Hetzner](https://www.hetzner.com/cloud/cost-optimized/), [Cloud Run](https://cloud.google.com/run/pricing)
- [WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849): installed apps on Apple phones don't share storage with Safari

**How the prices were worked out**

- Requests = mesas × 130 × 1.1 + schools × 2 × 40
- Cloudflare paid, with every overage rounded up to the next million: 5 + 0.30 per million requests over 10 + 0.02 per million CPU ms over 30 + 0.15 per million Durable Object requests over 1 + 12.50 per million GB-s over 0.4 + 1.00 per million rows written over 50
- Lambda and DynamoDB, São Paulo: 0.20 per million requests over 1, 0.0000133 per GB-s over 400,000 (Arm), 0.9375 per million writes, 0.1875 per million reads (3 per board refresh)
