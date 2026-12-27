# School view: plan

Status: **proposal, nothing built yet.** Prices, limits and laws were read on December 27, 2026, at the links in [Sources](#sources). This is an engineer's reading of the law, not legal advice.

A _fiscal general_ covers every mesa a party has in one school. Today this app serves one fiscal at one mesa, and nothing leaves the phone. This plan adds a screen with all the mesas of a school: turnout during the day, and the running count of each mesa after 18:00.

**Who sees it:** one fiscal general, and nobody else. One code connects them with the fiscales de mesa of their own party in that school.

## Summary

**Recommended design.** Each mesa that opts in sends its _totals_, never order numbers. After 18:00 it also sends the votes counted so far per list, and at the end the totals of the signed certificate. A Cloudflare Worker passes them to one Durable Object per school, and the fiscal general sees them live. There are no accounts: the fiscal general shares a school code and confirms each phone that joins. The first release needs no server at all.

**Cost.** Hosting cost doesn't decide this. One school uses about 1,000 requests on election day, so the free tier holds about 100 schools. A party in every school of the country would pay about USD 10 that month on Cloudflare. These figures come from a model, not from measurements.

**What does decide it:**

1. **The free tier fails hard.** Past 100,000 requests a day, the API answers with errors until 21:00 Buenos Aires time (00:00 UTC), which covers the whole count. Use the USD 5 paid plan in any month with a real election.
2. **The running count competes with watching the ballots.** The law isn't the obstacle, the fiscal's attention is. So the way to enter votes matters more than the server.
3. **Our own results are news from 18:00 to 21:00.** In October 2025 the official count had over 90% of mesas by 21:15. The running count is what fills those three hours.
4. **Running a server makes you responsible for the data.** Today there is none to be responsible for.

### Decisions for you

| #   | Decision                                                                                        | My pick                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Backend                                                                                         | Cloudflare Worker with one Durable Object per school. Runner-up: a Go server on a small São Paulo VPS, if you'd rather own the whole stack.     |
| 2   | Start with the version that has no server?                                                      | Yes. It is useful alone, tests whether fiscales generales want the screen, and stays as the fallback when the network fails.                    |
| 3   | How the fiscal enters the running count                                                         | Copy the totals from the _afiche_ at pauses. The alternative is one tap per vote read aloud. See [the comparison](#entering-the-running-count). |
| 4   | Who can use the live version before the [data question](#one-question-for-a-lawyer) is answered | Only people you know, as a pilot.                                                                                                               |

## How the day runs

| Time          | Fiscal de mesa                              | Fiscal general                                                       | What the app has to do                                                        |
| ------------- | ------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Before 08:00  | Finds the mesa, sets number and electors    | Creates the school, shares the code, sees who hasn't arrived         | Work with a code that was pasted, typed or read aloud                         |
| 08:00 - 18:00 | Records each voter                          | Walks between mesas, covers the ones without a fiscal, passes totals | Send totals when there is signal, and accept totals entered by hand           |
| Shift change  | Passes the _código de relevo_               | Needs the mesa to keep reporting                                     | Move the reporting to the new phone, never count a mesa twice                 |
| 18:00         | Checks voters against ballots               | Wants to know first about any mesa that doesn't match                | Show the difference at once                                                   |
| 18:00 - 21:00 | Watches the count, asks for the certificate | Follows every count, goes where there is trouble                     | Take the votes so far without hiding the ballots, then the certificate totals |
| After         | Goes home                                   | Compares certificates with the published results                     | Keep the board for 15 days, then delete it                                    |

Facts that shape the design:

- Nationally there were 109,046 mesas in 17,530 places in October 2025, about 6 mesas per school. Santa Fe had 8,473 in 1,458.
- A national fiscal general can act at a mesa next to the party's fiscal (Código Electoral Nacional, art. 56). Santa Fe allows one fiscal general per school, and not together with the party's fiscal at the same mesa (Ley 14.478, arts. 69 and 71).
- Parties are short of fiscales, so many mesas will have nobody using the app. The fiscal general must be able to fill in a mesa alone. With the single paper ballot, the number on the next stub minus the replaced ballots gives the turnout in a few seconds.
- The official manual tells fiscales to follow the count on the _afiche borrador_. It hangs where everyone at the mesa can see it. Each vote is one mark, and five marks make a square with a diagonal.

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
- **Off by default.** The fiscal turns it on per mesa, and sees the school's name and these exact values before the first send. A label stays on screen while sharing is on, and one tap stops it and deletes that mesa's data from the server.
- **At most one send every 5 minutes,** and only when something changed. Sending per voter would also reveal when each person voted.

### Joining and trust

One code, one fiscal general, one party.

| Secret      | Who has it                          | What it allows                                             | Form                                    |
| ----------- | ----------------------------------- | ---------------------------------------------------------- | --------------------------------------- |
| School code | The party's fiscales in that school | Ask to join. Nothing else.                                 | 12 characters, `K7QM3X-PD9TRA`, or a QR |
| Board key   | The fiscal general only             | See the board, confirm and remove mesas, delete everything | 128 random bits, kept in the phone      |
| Mesa key    | The mesa's phone                    | Send and read that one mesa                                | Never shown                             |

- **There is no viewing link.** The board opens on one phone at a time. To change phones, the fiscal general copies the board key, and the old phone closes.
- **Fiscales see only their own mesa,** never another mesa or the school's sum.
- **No accounts.** An account would tie a person to a party's school. Party affiliation is sensitive data under Ley 25.326, as the data protection agency's electoral guide says.
- **The server doesn't know which party it is.** Everyone in a school shares one, but the app never asks which. The school's name field asks people not to write it, and the vote form always has every list.

**What stops someone from another party who gets the code:**

1. **The code only lets them ask.** The mesa shows a 4-digit number, and the fiscal general sees the same number next to the request. They confirm only if their own fiscal reads it out, in person or by phone. There is no "confirm all".
2. **Until then nothing counts.** The request stays apart, and its numbers aren't in any sum.
3. **They'd learn nothing.** Even if confirmed by mistake, they see one mesa: the one they typed in. The harm is false numbers in that row, until the fiscal general removes it.
4. **The door closes.** Once all the mesas are in, the fiscal general closes the school to new requests, or changes the code.

The reverse trick is a false school that collects a rival's numbers. The fiscal sees the school's name before sending, and the 4-digit check fails if nobody they know can read it back.

Other cases:

- **Two phones on one mesa** are never added together. The last one that joined or received the relevo counts. If the other keeps sending a different number, the board shows both and the fiscal general picks.
- **A relevo carries the mesa key** in a new optional field of the código, which older versions ignore. That code already holds the order numbers, which are more sensitive than the key.
- **On an iPhone, a link isn't enough.** A link from WhatsApp opens in Safari, which doesn't share storage with the installed app. So joining also works by pasting or typing the code inside the app.

### Offline and conflicts

The app keeps counting with no signal, as today. The server is a mirror and never writes to the count.

- **Each report is the whole state,** not a change. If ten reports are lost, the eleventh fixes everything. There is no queue, only "the latest state has or hasn't arrived".
- **Order and repeats:** `seq` grows on the phone with each report. The server keeps the highest, ignores older ones, and answers a repeat with success. That makes every retry safe.
- **Retries:** after 30 seconds, doubling up to 5 minutes, with a random part. Also when the phone gets signal or the app comes back on screen.
- **Clocks:** the phone sends how old the number is, not what time it is. The server subtracts that from its own clock, so a phone with the wrong time does no harm.
- **Closed apps can't send.** Browsers don't let a closed page work in the background on every phone. Every row therefore shows its age ("hace 12 min") and turns grey after 30 minutes. Old data must never look live.
- **Nueva jornada** ends the sharing. Otherwise the next election would write over this one.

### After 18:00

| Stage       | The mesa sends                                                 | The board shows                                        |
| ----------- | -------------------------------------------------------------- | ------------------------------------------------------ |
| `voting`    | Voters so far                                                  | Turnout                                                |
| `closed`    | Final voters, from the padrón                                  | "Cerrada", and any gap with the app's own count        |
| `urn`       | Ballots in the urn                                             | The difference. At 5 or more, a red alert              |
| `counting`  | Votes so far per category and list, blank, null, _recurridos_  | "Parcial, 120 de 236 boletas", and the votes           |
| `certified` | The same fields from the signed certificate, plus _impugnados_ | "Certificado", and a warning if the votes don't add up |

**The urn check comes first.** The law annuls a mesa when voters and ballots differ by five or more (art. 114). The board points the fiscal general to that mesa while everyone is still there. It is the closing check proposed earlier for one mesa. It should be built first as an offline feature, and the school view then shares its result.

#### Entering the running count

| Method                                 | For                                                                                                                                            | Against                                                                                                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Copy the _afiche_ at pauses** (pick) | The fiscal watches every ballot and looks at the phone about every 50. A missed update does no harm, because the next one has the full totals. | The number is some minutes old. An error on the afiche is copied too.                                                                                                                         |
| One tap per vote read aloud            | Live, and a second count that is independent of the afiche                                                                                     | Eyes on the phone at each ballot, when a badly marked vote has to be questioned. About 240 ballots, one tap per category each. One missed tap leaves a wrong total until someone compares it. |
| Only the ballots read so far           | One number                                                                                                                                     | Doesn't say who is ahead, which is what you asked for                                                                                                                                         |

- **Built for the afiche:** each list has a +5 and a +1 button, because the afiche groups votes in fives. The total can also be typed.
- **Nothing is sent half-entered.** The fiscal finishes the round and presses "Enviar parcial".
- **It can be incomplete.** With the ballots read and the main lists filled in, the rest shows as "sin detallar". That way a rushed fiscal still sends something useful.
- **Mesas without a fiscal using the app:** the fiscal general reads the afiche and enters it on their own phone.
- **Tapping can be added later** without changing what is sent, because both methods end in the same totals. Practice mode is the place to compare them: same mock count, which method misses fewer bad ballots.

#### What the fiscal general sees

- **Per mesa:** stage, ballots read out of ballots in the urn, votes per list, and the age of the number.
- **For the school:** the sum of the latest number of each mesa, always with how much it covers: "612 de 1.430 boletas leídas, 2 de 6 mesas con certificado".
- **No estimate of what is missing.** Half an urn of a mesa isn't a fair sample of the school, and a guess would look like a result.

#### Certificate and corrections

- **The certificate replaces the partial.** They are never added. The form opens with the last partial filled in, and marks each list where the certificate differs.
- **A certificate with fewer votes than the partial** for a list gets a warning, on both phones. Either the partial was wrong or the certificate was copied wrong, and there is still time to ask.
- **Any total can go down.** A correction is a new report with a higher `seq`, and the board marks the row as corrected, with the time. "Empezar de nuevo" covers a recount.
- **Sums:** the official manual only requires voters to match ballots. The check that all votes add up to the ballots is ours, so it warns and never blocks.
- **Before 18:00** the count is locked, except in practice mode, because the law forbids starting it earlier (art. 101).
- **Always labelled:** "Parcial" or "Certificado" next to every number, and a fixed line: "Datos cargados por fiscales. No son resultados oficiales."
- **The board has no share or export button.** Anyone can still take a screenshot, so it also reminds the fiscal general of the hour before which results shouldn't be published.

**Lists and categories** change with every election, so each one is a data file in this repo, checked against the official ballot:

```json
{
  "id": "santa-fe-2027-general",
  "date": "2027-06-13",
  "noPublishingBefore": "23:00",
  "categories": [
    { "id": "gobernador", "lists": [{ "id": "501", "name": "…" }] }
  ]
}
```

One form covers the single ballot and party ballots, because only totals are entered. The national reform of December 2026 adds a "lista completa" box. It changes how a vote is marked, not the totals per category. Local categories differ in every town, so the first version only covers provincial and national ones.

**No photo of the certificate.** It has names and signatures of private people. WhatsApp already carries it, so the board only gets a "foto recibida" tick.

## The law

**The running count is fine, as I read it.** The ban covers one act, "publicar o difundir", and two things, "encuestas y proyecciones". A fiscal who tells their own fiscal general the votes already read aloud at the mesa isn't publishing, and counted votes are neither a poll nor a projection. Both are at the count by right: a fiscal general has the same powers as a fiscal de mesa.

| Rule                                                                                                                                                               | Effect on the design                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| National code, art. 71 h: no publishing or spreading polls or projections of the result until **3 hours** after closing. Art. 128 bis fines any person or company. | Doesn't reach this private board. It would reach a public page or a post with an estimate, so the app has neither. |
| Santa Fe, Ley 14.478, art. 151: the same kind of ban, until **5 hours** after closing                                                                              | The reminder says 23:00 there and 21:00 nationally. I didn't find the fine for breaking it.                        |
| National code, arts. 56, 57 and 102: fiscales watch the count, and get a signed certificate if they ask                                                            | The party already has these numbers by right                                                                       |
| Ley 25.326 and the agency's electoral guide (Res. 86/2019): political opinions are sensitive data, and a personal database must be registered                      | No accounts, names or party. No IP addresses in our logs. Automatic deletion.                                      |
| 2027 budget law, passed in December: data protection fines will range from ARS 100,000 to ARS 20,000 million                                                       | Raises the price of a mistake. I couldn't confirm that it is in force yet.                                         |

**What is still uncertain:** I found no ruling or agency opinion about parties reporting counts internally, for or against. What a person does with a screenshot is outside the app: a partial sum posted before the hour is a risk for whoever posts it.

### One question for a lawyer

With no names, accounts or party, but with IP addresses passing through the host and everyone in a school sharing one party: must the database be registered, who is responsible (whoever runs the app, or each party), and are a short notice and deletion after 15 days enough?

A pilot with people you know can go ahead without the answer. Opening the live version to everyone shouldn't.

Two earlier questions are gone. Whether showing sums to party coordinators counts as "difundir" no longer matters, because no coordinator sees them. It comes back if the audience ever grows. The one about deletion is now part of the question above.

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

| Call                                  | Key           | Notes                                                                      |
| ------------------------------------- | ------------- | -------------------------------------------------------------------------- |
| `POST /api/v1/schools`                | none          | Returns the code and the board key. Limited per address.                   |
| `POST /api/v1/schools/:id/mesas`      | school code   | Returns the mesa key. Waits for confirmation.                              |
| `PUT /api/v1/schools/:id/mesas/:n`    | mesa key      | The report. The answer includes how long to wait before the next.          |
| `DELETE /api/v1/schools/:id/mesas/:n` | mesa or board | Stop sharing, or remove a mesa                                             |
| `PATCH /api/v1/schools/:id`           | board         | Confirm mesas, enter totals by hand, change or close the code              |
| `GET /api/v1/schools/:id`             | board         | Snapshot, also used when WebSockets are blocked                            |
| `GET /api/v1/schools/:id/live`        | board         | WebSocket. One at a time. The key travels in a header, not in the address. |
| `DELETE /api/v1/schools/:id`          | board         | Deletes everything now                                                     |

**The answer that says how long to wait** lets the server slow every phone down during a peak, without a new version of the app.

**Data:** `school` (one row, hashed keys, date, deletion alarm), `mesa` (number, confirmed, active reporter) and `reporter` (hashed key, `seq`, latest state, a short series for the chart). Each report writes **one row**, because rows written have their own free limit of 100,000 a day.

### Security and abuse

- Keys are stored hashed. They never go in an address, because addresses end up in logs.
- Limits per school: 60 mesas, 4 phones per mesa, 8 KB per report, one report per phone every 20 seconds, 10 wrong codes per minute.
- **No strict limit per IP address on reports.** Phones on one mobile network can share an address, so it could block a whole school. Reports are limited by mesa key, and only creating schools is limited by address.
- **Anyone can use up the free tier.** 100 requests a second finish the day's 100,000 in 17 minutes. The free firewall allows one rate rule, and it needs the custom domain. On the paid plan the same attack for 13 hours costs about USD 2 at most.
- Set Cloudflare's spending limits, but high (for example USD 25 for Workers and 25 for Durable Objects). Reaching the limit switches the API off, which on election day is worse than the bill.

### Watching it run

Count reports accepted and refused by reason, schools active, open sockets, errors and response time. Turn off Cloudflare's automatic request logs (`invocation_logs: false`), because they record headers, which can include the client's address. An outside check calls `/api/health` every minute on election days.

## Cost

### Load

| Assumption               | Value                               | Where it comes from                                                       |
| ------------------------ | ----------------------------------- | ------------------------------------------------------------------------- |
| Mesas per school         | 6.2                                 | 109,046 / 17,530, October 2025                                            |
| Turnout reports per mesa | 120                                 | One every 5 minutes from 08:00 to 18:00. An upper bound.                  |
| Partial counts per mesa  | 10                                  | One every 50 ballots would be 5. Doubled for slow counts and corrections. |
| Other reports per mesa   | 10                                  | Joining, closing, urn, certificate                                        |
| Retries                  | 10% more                            | My estimate                                                               |
| Board                    | 1 per school, reconnecting 40 times | My estimate                                                               |
| Work per request         | 3 ms of CPU, 20 ms active           | My estimate, to be measured                                               |

| One election day    | Mesas   | Requests   | Free tier used |
| ------------------- | ------- | ---------- | -------------- |
| 1 school            | 7       | 1,100      | 1%             |
| 10 schools          | 62      | 9,900      | 10%            |
| 100 schools         | 622     | 99,800     | 100%           |
| Santa Fe, one party | 8,473   | 1,360,000  | 14 times over  |
| National, one party | 109,046 | 17,500,000 | 175 times over |

**The running count adds 7%.** The day's 120 turnout reports are the bulk of it.

**The peak after 18:00 is small.** With a partial every 15 minutes, all the mesas of the country make about 120 requests a second. If all of them sent in the same minute, 1,800. Each school only sees its own 6 mesas.

**The clock doesn't help the count.** Cloudflare's day ends at 21:00 in Buenos Aires, so the count shares its allowance with the whole day of voting. If the free tier runs out, it runs out in the worst hours.

### What moves the cost

| Choice                                              | Requests per school | Schools in the free tier |
| --------------------------------------------------- | ------------------- | ------------------------ |
| Turnout every 10 minutes, copied partials           | 590                 | 170                      |
| No running count                                    | 930                 | 107                      |
| **Turnout every 5 minutes, copied partials** (pick) | 1,000               | 100                      |
| The same, and the board asks every 30 s for 4 hours | 1,440               | 69                       |
| One request per voter, copied partials              | 1,810               | 55                       |
| One tap per vote, sent once a minute for 3 hours    | 2,160               | 46                       |
| Turnout every minute, copied partials               | 4,280               | 23                       |

**One mistake costs real money.** An open WebSocket must let the Durable Object sleep between messages (Cloudflare calls it hibernation). Without that, a national party would pay about USD 1,200 for a 12-hour day, and the free tier would hold two schools. A test has to cover it.

### Price

USD, before the taxes that Argentine cards add. "National" is one party in all 17,530 schools, for one election day in the month. "Tapping" is the same with one tap per vote.

| Option                         | Idle month            | 1 school | Santa Fe | National  | National, tapping | When it passes the limit                        |
| ------------------------------ | --------------------- | -------- | -------- | --------- | ----------------- | ----------------------------------------------- |
| Cloudflare free                | 0                     | 0        | -        | -         | -                 | Errors until 21:00. The app itself still loads. |
| **Cloudflare paid**            | 0 (cancel) or 5       | 5        | 5.15     | 10        | 21                | Bills on, up to the spending limit              |
| Lightsail VPS, São Paulo, 1 GB | 7, or 3 for two weeks | 7        | 7        | 7 to 12   | 12 or more        | Slows down or falls over                        |
| Fly.io, 256 MB (US price)      | 2.35                  | 2.35     | 2.35     | about 10  | 10 or more        | Slows down or falls over                        |
| Lambda + DynamoDB, São Paulo   | 0                     | 0        | 1.80     | 25        | 49                | Bills on                                        |
| Supabase Pro                   | 25                    | 25       | 25+      | about 200 | about 200         | Bills on                                        |

- Lambda is priced with a board that asks every 30 seconds, because its WebSockets are a separate product. The same board on Cloudflare costs 14 at national scale.
- Supabase's national figure is the 17,500 open boards, at USD 10 per 1,000.
- The VPS and Fly.io sizes for national scale are estimates. Tapping would hold 1,800 requests a second for up to three hours, so there a load test decides the size.
- Hetzner is cheap too (from EUR 5.99), but its small servers showed as unavailable, and they are in Europe.

**In short:** the running count doesn't change the recommendation. Below 100 schools everything is nearly free, and at national scale the main options differ by about USD 15. Choose by who gets up to fix it on a Sunday. With Cloudflare or AWS there is no machine to fix. With a VPS it is you, but in Go and with tools you know.

**Suggested spending:** free for development and rehearsals, then USD 5 in each month with a real election. For 2027 that is about USD 15.

## Testing and rehearsals

- **Rules:** random order, repeats, losses and wrong clocks must end in the same board as sending everything once.
- **API:** the same tests against the Worker, and later against any replacement.
- **Two phones:** relevo in the middle of the day, both reporting, one removed.
- **Intruder:** a phone with the code but no confirmation must change nothing and see nothing. A confirmed mesa must not reach another mesa's data.
- **Entering the count:** a mock count with bad ballots mixed in, once copying the afiche and once tapping. Measure the bad ballots missed and the wrong totals.
- **Load:** 100 schools for one hour, then everyone closing in the same minute and sending partials. Also proves that sleeping works, by reading the billed time.
- **Real phones:** iPhone and Android, installed and in the browser, with flight mode.
- **Practice mode:** an invented school with a full day in ten minutes. Fiscales can train with it, and it never mixes with real data.
- **No deploys to production** in the 48 hours before an election.
- **If the server fails on the day,** the board goes back to pasted summaries, with the numbers it already had.

## Delivery

Each step is one or more small PRs, and each one is useful or measurable alone.

| Step | What                                                                            | Server | What it proves                                                                             | Aim                                                                    |
| ---- | ------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 1    | School board from pasted summaries and typed totals                             | no     | A fiscal general wants this screen                                                         | February                                                               |
| 2    | Closing check for one mesa: padrón, app, urn                                    | no     | It finds real differences                                                                  | February                                                               |
| 3    | API, school code, confirmation, deletion, limits. Hidden.                       | yes    | Rules, cost per school, sleeping sockets                                                   | March                                                                  |
| 4    | Mesas share turnout, live board, privacy notice                                 | yes    | Fiscales turn it on, and it survives bad signal                                            | April 18, Santa Fe PASO, one school                                    |
| 5    | Stages after 18:00 and the urn alert                                            | yes    | It changes where the fiscal general goes                                                   | June 13, Santa Fe general, one school                                  |
| 6    | Running count and certificate, with one file per election. Practice mode first. | yes    | Fiscales enter it without missing bad ballots, and certificates match the published totals | June 13 in the same school if practice goes well, otherwise October 24 |

Steps 3 to 6 need the app on Cloudflare first (see #17). The Netlify copy doesn't show the option.

### When to stop

- **After step 1:** fiscales generales keep using plain WhatsApp.
- **After step 4:** fewer than half of the school's mesas report at least once an hour.
- **During step 6:** in practice, fiscales miss bad ballots because of the phone. Then keep the stages and the certificate, and drop the running count.

## Not in this plan

- Live sync between two phones of one mesa.
- Lists of who hasn't voted, for anyone but the fiscal at the mesa.
- Anyone above the fiscal general: coordinators, several schools in one view, or a national dashboard. It would change the legal reading and the data risk.
- A public results page, projections, seats or winners.
- Accounts.

## Sources

**Law and procedure**

- [Código Electoral Nacional](https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/19442/texact.htm): arts. 56, 57, 71, 101 and 102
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

- Requests = mesas × 140 × 1.1 + schools × 40. Tapping: 310 instead of 140.
- Cloudflare paid, with every overage rounded up to the next million: 5 + 0.30 per million requests over 10 + 0.02 per million CPU ms over 30 + 0.15 per million Durable Object requests over 1 + 12.50 per million GB-s over 0.4 + 1.00 per million rows written over 50
- Lambda and DynamoDB, São Paulo: 0.20 per million requests over 1, 0.0000133 per GB-s over 400,000 (Arm), 0.9375 per million writes, 0.1875 per million reads (3 per board refresh)
