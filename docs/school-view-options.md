# School view: options compared

The comparisons behind [the plan](school-view.md): similar platforms, web or native app, one copy or many, where to host it, and what it costs. None of it is needed for the steps without a server. Links are in the plan's [Sources](school-view.md#sources).

## Similar platforms

**Short answer: the idea exists, this version of it doesn't.** I found no tool that gives a fiscal general a board of the school with no server, no accounts and no names. But two public Argentine projects already do most of what the server steps (4 to 6) would add. Read on December 28, 2026.

### The closest ones

|                           | This plan                                     | [Urna Abierta](https://github.com/bafif/urna-abierta)                  | [Los Charrúas](https://github.com/josescheifler/Weblocal)                               | [fiscal.ar](https://fiscal.ar/)                          |
| ------------------------- | --------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| What it is                | A board for one school, on top of the counter | A whole system for a party's fiscales, free (AGPL)                     | One local party's website, with a section for fiscales                                  | The 2025 app of Fuerza Patria and Ciudad Futura          |
| Sees several mesas        | The fiscal general, one school                | The "jefe de distrito", the mesas they are given                       | The fiscal general loads the mesas of their school. The live board is for the campaign. | Results by district and circuit                          |
| Turnout during the day    | Each voter by order number, sent as a total   | Each voter crossed out on the padrón                                   | A total, typed now and then                                                             | Shows "asistencia". How it is collected isn't explained. |
| Running count after 18:00 | **Yes, partials**                             | Final count per list, with a photo                                     | Final count, with a photo                                                               | Results as each category is finished                     |
| No signal                 | QR, paste or typing                           | Works, and sends later                                                 | Needs a connection, from its description                                                | Not stated                                               |
| What a party must set up  | Nothing                                       | A server, the padrón, and a personal link for each person              | A server, the schools, and a user for each fiscal                                       | Not open to others, as far as I can see                  |
| Personal data             | None                                          | Names and documents of voters, and optional marks of political leaning | Names and documents of fiscales                                                         | Document or phone of each fiscal                         |
| Used in a real election   | The counter, yes. The board, no.              | Not yet, it says so itself                                             | Not stated. Its last change is from November 2026.                                      | Made for 2025                                            |

**Urna Abierta is the one to watch.** It began in November 2026, it changes every day, and it has a guide, an installer and its own load tests (200 mesas on a 1 GB server, in a lab). It is one person's work. National elections are still "under study" there. It has no partial counts and no mode without a server.

### Others

| Tool                                                                                                                                                                                                          | What it does                                                                                        | Why it isn't this                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [PRO's app, 2015](https://borderperiodismo.com/politica-y-economia/el-pro-usara-una-app-para-seguir-la-fiscalizacion-minuto-a-minuto-en-las-paso/)                                                            | A zone's fiscal general typed voters per mesa and results                                           | Internal, for one election. It shows that parties wanted this number. |
| [Fiscalizando, 2015 and 2019](https://www.iproup.com/innovacion/8456-bot-ico-tecnologia-e-innovacion-Elecciones-2019-lanzan-app-gratuita-para-fiscalizar-las-mesas)                                           | Free app from the IT workers' union: mesa open, missing ballots, voters so far, telegram            | Sends to a central server. I found no newer version.                  |
| [La Libertad Avanza, 2023](https://www.infobae.com/politica/2023/09/21/milei-ajusta-la-fiscalizacion-en-pba-una-app-para-seguir-las-mesas-voluntarios-y-fondos-para-llegar-a-40-mil-fiscales/)                | Is the fiscal there, missing ballots, photo of the certificate                                      | Internal. The campaign named lost signal as its weak point.           |
| [Padron SDE](https://play.google.com/store/apps/details?id=com.elecciones.fiscales&hl=es_AR)                                                                                                                  | Android app to record votes and certificates, 5,000+ downloads                                      | Needs its server. Its store page says that data isn't encrypted.      |
| [Escrutinio Córdoba](https://github.com/claudiaquirogaapp-commits/escrutinio), [Escrutinio Social](https://github.com/EscrutinioSocial/escrutinio-social), [Vigilante](https://github.com/jatitoam/vigilante) | Results from certificates, several with photos                                                      | Results only. The last two haven't changed since 2021 and 2023.       |
| [Fiscalizá PBA](https://github.com/monkeyhorde-cloud/fiscaliza.pba)                                                                                                                                           | A proposal for 2027 with a screen per school                                                        | Slides, no app yet                                                    |
| [Apollo](https://github.com/nditech/apollo), [Vhota](https://github.com/Vhota/tally-web)                                                                                                                      | Open source observation and parallel counts, any country                                            | For a central team. Vhota says not to use it in a real election yet.  |
| [Vote360](https://vote360.co/mexico), [Monitoreo de casillas](https://monitoreodecasillas.com/), [Personeros 21](https://desarrollo21.pe/apps/personeros21)                                                   | Paid systems in Mexico, Colombia and Peru. Vote360 has a general representative over several mesas. | No public price, and built around supporter lists or certificates     |
| [Labour's telling app](https://help.labour.org.uk/support/solutions/articles/103000301086-telling-app-how-to) (UK)                                                                                            | Type the number of each voter, like this app                                                        | Needs the party's voter database                                      |

### What it means for this plan

- **Steps 1 to 3 still make sense.** Nothing I found does them without a server, and they cost a fiscal nothing to try.
- **Before step 4, try Urna Abierta first.** If the QR board isn't enough on June 13, run one rehearsal with it before writing a server. It is a better answer for a party that wants crossed-out voters by name, and can run a server and register its database. It is a worse one for a fiscal general who only wants the numbers of a school that same day.
- **Build our server only if** that rehearsal shows that installing it, or loading the padrón, is too much for one school.
- **Its code can't be copied here freely.** With the AGPL, an app that includes it has to be published under the same licence. Ideas are fine.
- **What sets this app apart** is no names, no server and no setup, plus the partial counts. Those are the things to protect in each step.

### Where I looked

Web searches in Spanish, English and Portuguese, GitHub's search, and the pages above. I read the code or the README of every GitHub project in the tables. Some rows (PRO, Fiscalizando, La Libertad Avanza, Labour) come from press or help pages read on December 27.

**Not confirmed:** I installed none of them. Apps behind a party's login can't be seen from outside, so an internal one with the same board may exist. App stores can't be searched from here. I also couldn't read the page of [Electo](https://www.appelecto.com/), which shows nothing without running it.

## Web app or native app

**Pick: stay with the web app and QR. If a real election shows that scanning isn't enough, wrap this same app with Capacitor and add Bluetooth.** Flutter or two separate apps would mean writing it all again for the same result.

### What native would really add

| On election day                      | Web app today                             | Native app                                                                                                                                        |
| ------------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Link between phones, no internet** | QR, one scan at a time                    | Bluetooth LE between Android and iPhone. The totals of a mesa fit in about 100 bytes, so its low speed doesn't matter. This is the one real gain. |
| **Sending with the app closed**      | No                                        | Android can keep a visible service running. An iPhone only gets short moments that the system chooses.                                            |
| **Screen locked**                    | Stops                                     | Same as above                                                                                                                                     |
| **NFC between phones**               | No                                        | Android to Android, or Android read by an iPhone. Never from an iPhone.                                                                           |
| **Alerts to the fiscal general**     | Possible once installed, through a server | Same                                                                                                                                              |

Sending in the background matters less here than in most apps. A fiscal opens the app for every voter and at every pause of the count, and that is exactly when there is something to send.

**How the Bluetooth link would work:** the fiscal general's phone waits, and each mesa's phone finds it and hands over its totals, with the same `seq` rules as the QR. Passing by the classroom would be enough.

**What isn't known:** whether it reaches through classroom walls, and how often it connects between mixed phones. When an iPhone app is in the background, Android can't read what it announces, so the iPhone has to be the side that searches. Google's library for this, Nearby Connections, still had Bluetooth between Android and iPhone in internal testing in May 2025. A user reported it working in June 2026. Plain Bluetooth doesn't depend on it: Ditto, a commercial library, documents that link, and bitchat, an open source chat, is built on it.

### Platforms compared

The app has about 4,300 lines without tests: 800 of rules (tally, relevo, merging), 2,900 of screens and 500 of the rest. Its tests are another 2,800.

| Platform                         | What survives                                                                              | Bluetooth link                                                                                                               | Upkeep for one person who works in Go                           |
| -------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Web app** (pick)               | Everything                                                                                 | No                                                                                                                           | Lowest. One deploy.                                             |
| **Capacitor** (second)           | Almost everything. Storage has to move, because phones can clear a wrapped page's storage. | Through a plugin. The free community one can't make a phone findable, so it takes a paid one or our own in Kotlin and Swift. | One codebase, plus two store builds and a Mac                   |
| React Native                     | The rules, in TypeScript. All screens again.                                               | Plugins, same check needed                                                                                                   | One codebase and two stores. A second app if the web one stays. |
| Flutter                          | Nothing. Dart, all again.                                                                  | Plugins, same check needed. The Nearby one I read uses a different system on each platform and doesn't say they connect.     | One codebase and two stores, in a new language                  |
| Kotlin Multiplatform             | Nothing. Kotlin, all again.                                                                | Written per platform                                                                                                         | New language, two stores                                        |
| Separate Android and iPhone apps | Nothing, and everything is written twice                                                   | Full control                                                                                                                 | Highest: two languages, two apps                                |
| Go through `gomobile`            | Nothing. Only the rules could be in Go.                                                    | Written per platform                                                                                                         | Go for 800 lines, Kotlin and Swift for the other 3,500          |

### Getting it to the fiscales

|                              | Web app                                           | Store app                                                                                                  |
| ---------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **On the day**               | Open a link                                       | Find it in a store, sign in to the store, and download it over the school's signal                         |
| **Fees**                     | None                                              | Apple USD 99 a year, Google USD 25 once                                                                    |
| **Before the first release** | Nothing                                           | Google, for a new personal account: 12 testers for 14 days in a row, then a review of usually up to 7 days |
| **Each update**              | Live in minutes, and each phone taps "Actualizar" | Apple reviews 90% in under 48 hours. Google's time varies. Then each phone has to update.                  |
| **A bug on Saturday night**  | Fixed that night                                  | Maybe not on every phone, or on one platform only                                                          |

- **Installing outside the stores** gets harder: Android starts to require verified developers everywhere in 2027. The free account for small groups covers 20 devices.
- **Rules on elections:** I found none in either store's rules that stops an individual from publishing this. Google bans false content about voting or results, so "no oficial" has to stay visible. Apple rejects apps that are only a repackaged website, so a wrapped version needs the Bluetooth link to justify itself. Apple also asks for a company behind apps that need sensitive personal data, which is one more reason not to ask for a party.
- **Your name:** Google shows the developer's legal name, country and email in public. A link doesn't.

### What would change the pick

The limits below are my proposal, to be agreed before the test.

- **To Capacitor:** at a real school, the fiscal general can't get round all the mesas at least every 30 minutes, **and** the school has no usable signal, so the server wouldn't help either. If there is signal, build the server instead: it is less work and reaches further.
- **First, a small test:** two bare test apps, one Android and one iPhone, in a real school with the doors closed. If the link fails in more than 1 of 10 passes, Bluetooth isn't worth an app. This needs no store.
- **To Flutter or separate apps:** only if this became a product with people working on it full time.

**Time matters too.** The need would only show on June 13. To be on phones for October 24, a store version would then have to be in closed testing by mid-September. The web version can improve until the week before.

## One copy for everyone, or one per school or area?

**Pick: one copy.** Each school already gets its own small instance inside it: a separate Durable Object, with its own database, created when the fiscal general opens the school. Nothing has to be deployed for that.

| Option                                                   | What it gives                                                           | What it costs                                                                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **One copy, one Durable Object per school** (pick)       | Schools can't see or slow down each other. One version for all.         | One shared limit and one operator. USD 5 a month removes the free limit.                                                                                           |
| One Durable Object per area or region                    | A view across schools, which this plan leaves out on purpose            | The same number of requests, a failure reaches more schools, and deleting one school is no longer one call                                                         |
| One Worker per school or area, same account              | Nothing new                                                             | The free limit is per account, so they would all share it. Each needs its own deploy.                                                                              |
| One free account per school or area                      | More free requests on paper                                             | Cloudflare's terms forbid getting around usage limits, and creating accounts with scripts. The whole country would need about 175 accounts to save USD 10 a month. |
| Each area or party runs its own copy, on its own account | Its operator is in charge of its data, and a failure stays in that area | Someone with an account in each area, and every copy has to be on the same version on election day                                                                 |

- **An area doesn't bring the server closer.** Durable Objects don't run in South America, so all of them would be in the same place.
- **Keeping many copies updated is the real work.** Cloudflare has a deploy button that copies the repo to someone else's account. Its page doesn't say how later fixes reach those copies, so each operator would have to pull them.
- **The last option stays open with no extra work.** The app and its API share one address, so a copy on another account already works alone. It makes sense if a party wants to be in charge of its own data, not to save money. The [question for a lawyer](school-view.md#one-question-for-a-lawyer) about who is responsible may point there.

## Compared designs

| Option                              | For                                                                         | Against                                                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Worker + Durable Objects** (pick) | No servers to patch, costs nothing between elections, live updates included | TypeScript, not Go. Tied to Cloudflare. Durable Objects don't run in South America, so they land in the eastern US. |
| Worker + D1                         | Plain SQL over all schools                                                  | One shared database for everyone, and live updates need Durable Objects or polling anyway                           |
| Go + SQLite on a small VPS          | Go, Docker, Terraform. Easy to move and to debug.                           | One machine that must not fail on one particular Sunday. Patches, TLS, backups and alerts all year.                 |
| Go container on Fly.io              | Go, and less to run than a VPS                                              | Still one machine with one disk                                                                                     |
| Go on AWS Lambda + DynamoDB         | Go, runs in São Paulo, no servers                                           | The most parts to set up. Live updates need API Gateway WebSockets, or polling.                                     |
| Supabase                            | Quick to start                                                              | The free project pauses after a week without use, and Pro is USD 25 a month                                         |

Cloud Run is left out because it has no disk of its own, so it would need a separate paid database.

**With no backend:** the QR board covers one school with nobody to pay and nothing to run. Compare each option against that first.

**The way out:** the API is plain HTTP and JSON, and its tests run against any address. A Go server that passes the same tests can replace the Worker without touching the app.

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

**In short:** neither the running count nor the QR changes the recommendation. The QR makes the server less urgent and a bad day less serious. Below 100 schools everything is nearly free, and at national scale the main options differ by about USD 15. Choose by who gets up to fix it on a Sunday. With Cloudflare or AWS there is no machine to fix. With a VPS it is you, but in Go and with tools you know.

**Suggested spending:** free for development and rehearsals, then USD 5 in each month with a real election. For 2027 that is about USD 5, or 10 with the rehearsal on the paid plan.

### How the prices were worked out

- Requests = mesas × 140 × 1.1 + schools × 40. Tapping: 310 instead of 140.
- Cloudflare paid, with every overage rounded up to the next million: 5 + 0.30 per million requests over 10 + 0.02 per million CPU ms over 30 + 0.15 per million Durable Object requests over 1 + 12.50 per million GB-s over 0.4 + 1.00 per million rows written over 50
- Lambda and DynamoDB, São Paulo: 0.20 per million requests over 1, 0.0000133 per GB-s over 400,000 (Arm), 0.9375 per million writes, 0.1875 per million reads (3 per board refresh)
