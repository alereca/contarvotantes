# School view: plan

Status: **proposal, nothing built yet.** Prices, limits and laws were read on December 27, 2026, at the links in [Sources](#sources). This is an engineer's reading of the law, not legal advice.

A _fiscal general_ covers every mesa a party has in one school. Today this app serves one fiscal at one mesa, and nothing leaves the phone. This plan adds a screen with all the mesas of a school: turnout during the day, and the running count of each mesa after 18:00.

**Who sees it:** one fiscal general, and nobody else. One code connects them with the fiscales de mesa of their own party in that school.

## Summary

**Recommended design.** Each mesa that opts in sends its _totals_, never order numbers. After 18:00 it also sends the votes counted so far per list, and at the end the totals of the signed certificate. A Cloudflare Worker passes them to one Durable Object per school, and the fiscal general sees them live. There are no accounts: the fiscal general shares a school code and confirms each phone that joins. **The first releases need no server at all:** the mesa's phone shows a QR with its totals, and the fiscal general scans it.

**Cost.** Hosting cost doesn't decide this. One school uses about 1,000 requests on election day, so the free tier holds about 100 schools. A party in every school of the country would pay about USD 10 that month on Cloudflare. These figures come from a model, not from measurements. [The options](school-view-options.md#cost) have the detail.

**What does decide it:**

1. **The free tier fails hard.** Past 100,000 requests a day, the API answers with errors until 21:00 Buenos Aires time (00:00 UTC), which covers the whole count. Use the USD 5 paid plan in any month with a real election.
2. **The running count competes with watching the ballots.** The law isn't the obstacle, the fiscal's attention is. So the way to enter votes matters more than the server.
3. **Our own results are news from 18:00 to 21:00.** In October 2025 the official count had over 90% of mesas by 21:15. The running count is what fills those three hours.
4. **Running a server makes you responsible for the data.** Today there is none to be responsible for.

**Does it exist already?** Not without a server. Two public projects already cover much of the server steps, and one of them, Urna Abierta, should be tried before writing our own. See [similar platforms](school-view-options.md#similar-platforms).

### Decisions for you

| #   | Decision                                                                                        | My pick                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Backend, needed only from step 4                                                                | Cloudflare Worker with one Durable Object per school. Runner-up: a Go server on a small São Paulo VPS, if you'd rather own the whole stack.                               |
| 2   | Start with the versions that have no server?                                                    | Yes. A board filled by QR works with no signal, and it may turn out to be enough. It also stays as the fallback when the network fails.                                   |
| 3   | Web app or native app                                                                           | Stay with the web app. If scanning isn't enough on the day, wrap it with Capacitor and add Bluetooth. See [the comparison](school-view-options.md#web-app-or-native-app). |
| 4   | How the fiscal enters the running count                                                         | Copy the totals from the _afiche_ at pauses. The alternative is one tap per vote read aloud. See [the comparison](#entering-the-running-count).                           |
| 5   | Who can use the live version before the [data question](#one-question-for-a-lawyer) is answered | Only people you know, as a pilot.                                                                                                                                         |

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

## The first releases: a school board with no server

The board fills in three ways, and none needs a server:

1. **Scanning a QR.** The fiscal de mesa taps "Mostrar QR", and the fiscal general scans it when walking past. It works with no signal at all.
2. **Pasting summaries.** The app already writes one for WhatsApp: `Mesa 1234 / Votaron 214 de 350 electores / Actualizado a las 14:02`. The fiscal general pastes all the messages of the group at once. See [the rules for pasting](#pasted-summaries).
3. **Typing.** For mesas where nobody uses the app.

It costs nothing, works on Netlify today, and changes nothing legally. If fiscales generales don't use it, the rest of this plan isn't worth building.

**If the fiscal general's phone is lost,** this first board goes with it. The mesas still have their numbers, so one more walk fills it again.

**What the server adds** is not having to walk or paste: the numbers arrive by themselves, and a mesa in trouble shows at once. With 6 mesas in one building, that may matter less than it sounds. June 13 will tell.

### Pasted summaries

Today's summary has a time and nothing else: no date, no `seq`, no phone. A mesa without a number prints "Resumen de la jornada" instead of `Mesa N`. So the summary gets one more line, and the board gets rules for the old ones.

- **New line at the end:** `Informe 41 · 13/6 · k3f9`, which is the `seq`, the date and a short form of the phone's identifier. With it, a pasted summary follows the same rules as a QR.
- **Old summaries, without that line,** never replace a QR or a summary that has it. Between two old ones, the later time wins. Against a typed total, the later time wins too.
- **Nothing is applied before a preview.** It lists each mesa with its old and new number. Another day's date is left out. An old summary can't show its day, so the preview says so. It also marks one with a time later than now, or with fewer voters than the board has.
- **No mesa number:** the preview asks which mesa it is. The new version also asks for the number before sharing.
- A pasted number is marked "pegado", because anyone can edit a message.

## Inside the school, without internet

**Short answer:** for a web app, one-way QR is the only local option that works today between any two phones, with nothing else in the school. A web app can't find nearby phones or accept a connection from one. A native app can, over Bluetooth, and [the platform comparison](school-view-options.md#web-app-or-native-app) weighs that.

| Option                       | Android and iPhone?                                    | What the school needs                                                                     | When a phone locks or moves                                                                  | Verdict                                                                       |
| ---------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **One-way QR**               | Yes, in the app                                        | Nothing                                                                                   | Doesn't matter, there is no connection                                                       | **Build it**                                                                  |
| SMS with the summary         | Yes                                                    | Phone signal, but no data                                                                 | Doesn't matter                                                                               | Already works from the share button                                           |
| WebRTC, phone to phone       | Both support it                                        | One Wi-Fi or hotspot that lets phones see each other, and a QR in each direction per mesa | The connection can drop, and a new one needs both QRs again                                  | No                                                                            |
| A small server in the school | Android yes, with a permission. iPhone not reliably.   | A laptop or Raspberry Pi, its own Wi-Fi, power, and someone who looks after it            | Reconnects by itself                                                                         | No                                                                            |
| NFC, phone to phone          | No                                                     | -                                                                                         | -                                                                                            | Not possible from a web app                                                   |
| NFC sticker on the mesa      | An Android writes it. Recent iPhones can only read it. | One sticker per mesa, and phones with NFC                                                 | Doesn't matter                                                                               | No, QR does the same                                                          |
| Web Bluetooth                | No, Safari doesn't have it                             | -                                                                                         | -                                                                                            | No                                                                            |
| Native app, Bluetooth LE     | Yes, with work                                         | The app installed on every phone, within Bluetooth range                                  | Works best with both screens on. An iPhone in the background is hard for an Android to find. | [Only if a test shows the need](school-view-options.md#web-app-or-native-app) |

### One-way QR

**What it carries:** the same totals that the server would get, the mesa number, an identifier of that phone, and `seq`. Never order numbers.

```text
CVT1:1234/350/214/30214465/k3f9/41
```

In order: mesa, electors, voters so far, the time in minutes since 1970, the phone's identifier, and `seq`. It is plain text, so it can be checked by eye and later versions can add fields at the end.

**It isn't a link, on purpose.** An iPhone's camera would open a link in Safari, which doesn't share storage with the installed app, so the totals would never reach the board. The scan always happens inside the app, on every phone. If someone uses the phone's own camera, they get a text that can be pasted into the board.

Sizes from a sample encoding, not yet tried on phones:

| Content                  | Characters | QR size |
| ------------------------ | ---------- | ------- |
| Turnout only             | 34         | 29 × 29 |
| 3 categories of 15 lists | 139        | 49 × 49 |
| 5 categories of 30 lists | 359        | 73 × 73 |

One still image is enough in every case.

**Trust with no server is in person.** The fiscal general scans the phone of someone they know, so the first scan of a phone also confirms its mesa. A different phone showing the same mesa brings up a question before anything changes. A signature would add little here: whoever holds the phone could sign too.

**It joins the live version without conflicts:**

- Each phone creates its own key, and its identifier is a short hash of that key. Until a server exists there is nothing to prove, so step 1 uses a random identifier. A mesa confirmed by QR can later join the server and prove that it is the same phone.
- There is **one `seq` per phone**, the same for QR, paste and server. It is only compared with other reports of that same phone: the highest wins, however it arrived. Scanning an old QR, or a photo of one, never replaces a newer report.
- **Between two phones of one mesa, `seq` says nothing.** The active phone counts. After a relevo, the first scan of the new phone shows "Mesa 1234 cambió de teléfono", and one tap makes it the active one.
- The fiscal general's phone uploads what it scanned when it has signal, so the board survives a change of phone.
- A typed total stays until the next scan of that mesa, or a pasted summary with a later time. It is marked "a mano". A QR older than the typed total asks first: it can be a screen left open since before the correction, or a slow clock.

**The dependency:** iPhones have no barcode reader for web pages (it is off by default in Safari), so the app needs a library. I'd use [`qr`](https://www.npmjs.com/package/qr): it writes and reads codes, has no dependencies of its own, a license that allows this use (MIT or Apache 2.0), and a release from September 2026. By its own figures it adds about 15 KB compressed. The older `jsqr` hasn't been updated since 2021, and `zxing-wasm` weighs over 400 KB.

**Known annoyance:** an installed app on iPhone asks for the camera again each time it is opened. The mesa's phone never needs the camera, only the fiscal general's.

### Why not NFC

- **From the web app:** only Chrome on Android has it, not Safari or Samsung Internet. It reads and writes stickers, and leaves out phone to phone on purpose.
- **A sticker as a mailbox:** the mesa's Android writes its totals, and the fiscal general reads them. An iPhone XS or later can read it without an app, but it opens Safari, which doesn't share data with the installed app. A mesa with an iPhone can't write. Anyone at the table can also read the sticker or write over it.
- **With a native app:** Android removed its phone-to-phone feature in version 14. An Android can still act as a card that another phone reads. An iPhone can only do that for uses Apple approves, such as payments, keys and tickets. This isn't one of them.

A tap also needs both phones together, like a scan. So NFC costs more and reaches fewer phones, for the same walk.

### Why not a local network

- **Finding each other:** browsers hide a phone's local address behind a name that only resolves if the Wi-Fi allows multicast. Many shared networks block it, or keep clients apart. I'd expect that in schools but haven't measured it.
- **Reaching a server in the school:** Chrome lets a secure page open a private address after a permission. WebKit merged a similar change in September 2026, still behind a setting. The way around it is a real certificate for a private address, which is one more thing to break on the day.
- **Staying connected:** iPhones suspend a web app when the screen locks. The fiscal general's phone would have to stay on and open all day to be the center.
- **Range:** a phone's hotspot has to reach every classroom through the walls. Not checked.

A local network only wins where there is Wi-Fi without internet and nobody can walk between mesas. In a school the fiscal general walks anyway.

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

| Secret      | Who has it                                | What it allows                                             | Form                                    |
| ----------- | ----------------------------------------- | ---------------------------------------------------------- | --------------------------------------- |
| School code | The party's fiscales in that school       | Ask to join. Nothing else.                                 | 12 characters, `K7QM3X-PD9TRA`, or a QR |
| Board key   | The fiscal general only                   | See the board, confirm and remove mesas, delete everything | 128 random bits, kept in the phone      |
| Phone key   | Each phone that reports, which creates it | Send and read that one mesa                                | Never leaves the phone                  |
| Relevo pass | The next phone of the mesa                | Become the active phone, once                              | Random, inside the código de relevo     |

- **There is no viewing link.** The board opens on one phone at a time. To change phones, the fiscal general copies the board key, and the old phone closes.
- **A lost phone needs a copy made before.** When the school is created, the app offers to save the board key as a QR or a text, and says that whoever has it sees the board. With the copy, any phone opens the board and the lost one closes. Without it, the fiscal general creates the school again, the mesas join with the new code, and their next reports fill it. The old school can't be opened by anyone, and deletes itself after 15 days.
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

- **Two phones on one mesa** are never added together. Only the active one counts: the last one that was confirmed or used a relevo pass. If the other keeps sending a different number, the board shows both and the fiscal general picks.
- **A relevo carries a pass, not a key.** Each phone keeps its own key and its own `seq`. When a phone joins, it registers the hash of a random pass. Its código de relevo carries that pass in a new optional field, which older versions ignore. Once the new fiscal accepts sharing, their phone uses the pass, with its own key, and becomes the active one with no need to confirm it again. Each pass works once, and the phone then registers a new one. It works even if the old phone has no signal by then.
- **The old phone may go on counting,** because a relevo copies the data and doesn't move it. Its reports are kept, but they don't count. A relevo back to it works the same way, with the new phone's pass.
- **A pass that leaks** can be used by someone else first. The board says that the mesa changed phone, and the fiscal general can undo it. The real phone then asks to join like any other.
- **On an iPhone, a link isn't enough.** A link from WhatsApp opens in Safari, which doesn't share storage with the installed app. So joining also works by pasting or typing the code inside the app.

### Offline and conflicts

The app keeps counting with no signal, as today. The server is a mirror and never writes to the count.

- **Each report is the whole state,** not a change. If ten reports are lost, the eleventh fixes everything. There is no queue, only "the latest state has or hasn't arrived".
- **Order and repeats:** `seq` grows on the phone with each report. The server keeps the highest of each phone, ignores older ones, and answers a repeat with success. That makes every retry safe.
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

| Rule                                                                                                                                                               | Effect on the design                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| National code, art. 71 h: no publishing or spreading polls or projections of the result until **3 hours** after closing. Art. 128 bis fines any person or company. | Doesn't reach this private board. It would reach a public page or a post with an estimate, so the app has neither.                                                 |
| Santa Fe, Ley 14.478, art. 151: the same kind of ban, until **5 hours** after closing                                                                              | The reminder says 23:00 there and 21:00 nationally. I didn't find the fine for breaking it.                                                                        |
| National code, arts. 56, 57 and 102: fiscales watch the count, and get a signed certificate if they ask                                                            | The party already has these numbers by right                                                                                                                       |
| Ley 25.326 and the agency's electoral guide (Res. 86/2019): political opinions are sensitive data, and a personal database must be registered                      | No accounts, names or party. No IP addresses stored or in our logs, only [a one-minute counter](#security-and-abuse) when a school is created. Automatic deletion. |
| 2027 budget law, passed in December: data protection fines will range from ARS 100,000 to ARS 20,000 million                                                       | Raises the price of a mistake. I couldn't confirm that it is in force yet.                                                                                         |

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

**The other hosts, one copy or many, and the cost** are compared in [the options](school-view-options.md#compared-designs).

### API

| Call                                  | Key                         | Notes                                                                                                                                                      |
| ------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/schools`                | none                        | Returns the code and the board key. Limited per address, see below.                                                                                        |
| `POST /api/v1/schools/:id/mesas`      | school code, or relevo pass | Registers the phone's key and the hash of its next pass. With the code it waits for confirmation, unless it was scanned. With a pass it is active at once. |
| `PUT /api/v1/schools/:id/mesas/:n`    | phone key                   | The report. The answer includes how long to wait before the next.                                                                                          |
| `DELETE /api/v1/schools/:id/mesas/:n` | phone or board              | Stop sharing, or remove a mesa                                                                                                                             |
| `PATCH /api/v1/schools/:id`           | board                       | Confirm mesas, enter totals by hand, change or close the code                                                                                              |
| `GET /api/v1/schools/:id`             | board                       | Snapshot, also used when WebSockets are blocked                                                                                                            |
| `GET /api/v1/schools/:id/live`        | board                       | WebSocket. One at a time. The key travels in a header, not in the address.                                                                                 |
| `DELETE /api/v1/schools/:id`          | board                       | Deletes everything now                                                                                                                                     |

**The answer that says how long to wait** lets the server slow every phone down during a peak, without a new version of the app.

**Data:** `school` (one row, hashed keys, date, deletion alarm), `mesa` (number, confirmed, active reporter) and `reporter` (one per phone: hashed key, hashed relevo pass, `seq`, latest state, a short series for the chart). Each report writes **one row**, because rows written have their own free limit of 100,000 a day.

### Security and abuse

- Keys are stored hashed. They never go in an address, because addresses end up in logs.
- Limits per school: 60 mesas, 4 phones per mesa, 8 KB per report, one report per phone every 20 seconds, 10 wrong codes per minute.
- **No strict limit per IP address on reports.** Phones on one mobile network can share an address, so it could block a whole school. Reports are limited by phone key, and only creating schools is limited by address.
- **Where that address is kept:** only in the counter of Cloudflare's rate limit, with a window of one minute. Our code never stores or logs it. The limit is loose (10 schools a minute), because phones share addresses and Cloudflare's count is approximate. The privacy notice has to say this.
- **Anyone can use up the free tier.** 100 requests a second finish the day's 100,000 in 17 minutes. The free firewall allows one rate rule, and it needs the custom domain. On the paid plan the same attack for 13 hours costs about USD 2 at most.
- Set Cloudflare's spending limits, but high (for example USD 25 for Workers and 25 for Durable Objects). Reaching the limit switches the API off, which on election day is worse than the bill.

### Watching it run

Count reports accepted and refused by reason, schools active, open sockets, errors and response time. Turn off Cloudflare's automatic request logs (`invocation_logs: false`), because they record headers, which can include the client's address. An outside check calls `/api/health` every minute on election days.

## Testing and rehearsals

- **Rules:** random order, repeats, losses and wrong clocks must end in the same board as sending everything once.
- **API:** the same tests against the Worker, and later against any replacement.
- **Two phones:** relevo in the middle of the day, both reporting, one removed. The new phone starts at `seq` 1 and must still win. A pass used twice must fail the second time.
- **Pasting:** an old summary after a newer QR, yesterday's messages, a mesa without a number, the same message twice.
- **Intruder:** a phone with the code but no confirmation must change nothing and see nothing. A confirmed mesa must not reach another mesa's data.
- **Entering the count:** a mock count with bad ballots mixed in, once copying the afiche and once tapping. Measure the bad ballots missed and the wrong totals.
- **Load:** 100 schools for one hour, then everyone closing in the same minute and sending partials. Also proves that sleeping works, by reading the billed time.
- **Real phones:** iPhone and Android, installed and in the browser, with flight mode.
- **Practice mode:** an invented school with a full day in ten minutes. Fiscales can train with it, and it never mixes with real data.
- **No deploys to production** in the 48 hours before an election.
- **If the server fails on the day,** the board goes back to QR and pasted summaries, with the numbers it already had.
- **QR:** the largest one, read between an old Android and an iPhone in both directions, in a dark classroom and with a cracked screen. Also with the iPhone's own camera, which must not open anything. Then the same mesa by QR and by server, in every order.

## Delivery

Each step is one or more small PRs, and each one is useful or measurable alone.

| Step | What                                                                                   | Server | What it proves                                                                             | Aim                                                                    |
| ---- | -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| 1a   | School board from pasted summaries and typed totals. No new dependency, no camera.     | no     | A fiscal general wants this screen                                                         | January                                                                |
| 1b   | QR, with the `qr` library                                                              | no     | Scanning works on real phones                                                              | February                                                               |
| 2    | Closing check for one mesa: padrón, app, urn. Also in the QR.                          | no     | It finds real differences                                                                  | April 18, Santa Fe PASO, one school                                    |
| 3    | Running count and certificate, by QR, with one file per election. Practice mode first. | no     | Fiscales enter it without missing bad ballots, and certificates match the published totals | June 13, Santa Fe general, one school                                  |
| 4    | API, school code, confirmation, deletion, limits. Hidden.                              | yes    | Rules, cost per school, sleeping sockets                                                   | July, only if June 13 shows the need and Urna Abierta doesn't cover it |
| 5    | Live turnout, stages and urn alert, privacy notice                                     | yes    | Fiscales turn it on, and it survives bad signal                                            | September, a rehearsal with real phones in one school                  |
| 6    | Live running count and certificate                                                     | yes    | It arrives in time to change where the fiscal general goes                                 | October 24, national, the same school as in June                       |

**The backend can wait until after June 13.** The first three steps don't use it. April 18 only tests turnout and the closing check, in one school. June 13 is the first real test of the running count by QR, which is what fills 18:00 to 21:00. Deciding on a server before that would be a guess.

**What this order costs:** the live version has its first real election on October 24, with only a rehearsal before. That is acceptable because the QR board, already used twice, stays as the fallback.

Steps 4 to 6 need the app on Cloudflare first (see #17). The Netlify copy doesn't show the option.

### When to stop

- **After step 1a:** fiscales generales keep using plain WhatsApp.
- **Before step 4, with the results of June 13:** walking and scanning turned out to be enough, count included. That means that every mesa was scanned at least every 30 minutes from 18:00 on. Then there is no server to build, pay for or answer for. If it wasn't enough, signal decides: with signal, rehearse once with [Urna Abierta](school-view-options.md#what-it-means-for-this-plan) and build our own server only if it is too much for one school. Without signal, test [Bluetooth](school-view-options.md#what-would-change-the-pick).
- **During step 3:** in practice mode, fiscales miss bad ballots because of the phone. Then keep the stages and the certificate, and drop the running count.
- **After step 5:** fewer than half of the school's mesas report at least once an hour.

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

- Cloudflare: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), [limits](https://developers.cloudflare.com/workers/platform/limits/), [static files past the limit](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [spending limits](https://developers.cloudflare.com/billing/manage/spend-management/), [locations](https://developers.cloudflare.com/durable-objects/reference/data-location/), [rate rules](https://developers.cloudflare.com/waf/rate-limiting-rules/), [rate limit in a Worker](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), [terms](https://www.cloudflare.com/terms/) (section 2.2.1), [deploy button](https://developers.cloudflare.com/workers/platform/deploy-buttons/)
- AWS: [Lightsail](https://aws.amazon.com/lightsail/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [DynamoDB](https://aws.amazon.com/dynamodb/pricing/on-demand/). São Paulo unit prices come from AWS's public price list files.
- [Fly.io](https://docs.fly.io/about/pricing), [Supabase](https://supabase.com/pricing), [Hetzner](https://www.hetzner.com/cloud/cost-optimized/), [Cloud Run](https://cloud.google.com/run/pricing)
- [WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849): installed apps on Apple phones don't share storage with Safari

**Phone to phone**

- QR: [barcode reader support](https://caniuse.com/mdn-api_barcodedetector), [iPhone camera permission, WebKit bug 327237](https://bugs.webkit.org/show_bug.cgi?id=327237), [`qr`](https://www.npmjs.com/package/qr)
- NFC: [Web NFC in Chrome](https://developer.chrome.com/docs/capabilities/nfc), [support table](https://caniuse.com/webnfc), [iPhone reading stickers](https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading), [Android as a card](https://developer.android.com/develop/connectivity/nfc/hce), [Apple's approved uses](https://developer.apple.com/support/nfc-se-platform), [Android Beam](https://en.wikipedia.org/wiki/Android_Beam)
- Local network: [Chrome's permission](https://developer.chrome.com/blog/local-network-access), [WebKit's change](https://github.com/WebKit/WebKit/pull/72974), [hidden local addresses](https://bloggeek.me/psa-mdns-and-local-ice-candidates-are-coming/), [Web Bluetooth support](https://caniuse.com/web-bluetooth)
- Native: [Nearby Connections on iPhone](https://github.com/google/nearby/issues/1619), [Bluetooth in the background on iPhone](https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html), [an Apple engineer on Android finding it](https://developer.apple.com/forums/thread/837516), [Ditto](https://docs.ditto.live/home/faq), [how phones message over Bluetooth](https://www.offlineprotocol.com/learning/bluetooth-le/how-do-iphone-and-android-message-over-bluetooth)
- Platforms: [Capacitor](https://capacitorjs.com/docs), [its storage advice](https://capacitorjs.com/docs/guides/storage), [community Bluetooth plugin](https://github.com/capacitor-community/bluetooth-le), [paid Bluetooth plugin](https://capawesome.io/docs/sdks/capacitor/bluetooth-low-energy/), [Flutter Nearby plugin](https://pub.dev/packages/flutter_nearby_connections_plus), [Go on mobile](https://go.dev/wiki/Mobile)
- Stores: [Apple's rules](https://developer.apple.com/app-store/review/guidelines/), [Apple's review times](https://developer.apple.com/distribute/app-review/), [Apple's fee](https://developer.apple.com/programs/enroll/), [Google's testing rule](https://support.google.com/googleplay/android-developer/answer/14151465), [Google's fee](https://support.google.com/googleplay/android-developer/answer/6112435), [Google on misleading content](https://support.google.com/googleplay/android-developer/answer/17006354), [public developer details](https://support.google.com/googleplay/android-developer/answer/13628312), [Android developer verification](https://developer.android.com/blog/posts/android-developer-verification-rolling-out-to-all-developers-on-play-console-and-android-developer-console)
