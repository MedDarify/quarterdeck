# Quarterdeck

A sales dashboard that says where the quarter ends while you can still change it. It shows what is booked, what is still open and
which deals need somebody, for the whole team or for one person.

![The report by day](docs/screens/report.webp)

The idea starts from the [Dealwren template](https://buildindex.dev/templates/dealwren). The name, the look, the code and the
sample company are Quarterdeck’s own. It is a practice project: the people, the customers and the numbers are made up.

## What it does

| View | What you do there |
| --- | --- |
| **Front page** | Before you sign in: win or lose four open deals and watch the end of the quarter move. One press opens the sample company. |
| **Report** | See the quota, the way to it day by day, the forecast, the months, the team and the deals that need a hand. |
| **Leads** | Sort people who asked, choose some and give them to a colleague, with one step back. Turn a lead into a deal. |
| **Pipeline** | Drag deals from stage to stage, or to “Won” and “Lost”. As a list, too. |
| **Team** | Compare people, see on which days they talk to customers, change a quota, add a colleague. |
| **Papers** | Print or download a report, a proposal to sign, a brief for a call and a commission statement as PDF. |

Search is on `Ctrl K`. News of a won deal reaches every open browser at once. Day and night mode follow the computer until you
press the sun or the moon.

![The front page: a chart of the quarter beside four open deals with buttons to win or lose them](docs/screens/front.webp)

| Night | Phone |
| --- | --- |
| ![The report by night](docs/screens/report-night.webp) | ![Leads on a phone](docs/screens/phone.webp) |

| Pipeline | Team |
| --- | --- |
| ![The board with four stages](docs/screens/pipeline.webp) | ![One card for each person](docs/screens/team.webp) |

| Papers | One deal |
| --- | --- |
| ![A proposal ready to sign](docs/screens/papers.webp) | ![A deal in its panel](docs/screens/deal.webp) |

## Tech stack

**Front end**, in `frontend/`

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://nextjs.org"><img src="docs/logos/nextjs.svg" width="64" height="64" alt="" /></a><br /><b>Next.js</b><br />16</td>
    <td align="center" valign="top" width="120"><a href="https://react.dev"><img src="docs/logos/react.svg" width="64" height="64" alt="" /></a><br /><b>React</b><br />19</td>
    <td align="center" valign="top" width="120"><a href="https://www.typescriptlang.org"><img src="docs/logos/typescript.svg" width="64" height="64" alt="" /></a><br /><b>TypeScript</b><br />5</td>
    <td align="center" valign="top" width="120"><a href="https://tailwindcss.com"><img src="docs/logos/tailwind-css.svg" width="64" height="64" alt="" /></a><br /><b>Tailwind CSS</b><br />4</td>
    <td align="center" valign="top" width="120"><a href="https://ui.shadcn.com"><img src="docs/logos/shadcn-ui.svg" width="64" height="64" alt="" /></a><br /><b>shadcn/ui</b><br />on Base UI</td>
    <td align="center" valign="top" width="120"><a href="https://redux-toolkit.js.org/rtk-query/overview"><img src="docs/logos/redux.svg" width="64" height="64" alt="" /></a><br /><b>RTK Query</b><br />Redux Toolkit 2</td>
  </tr>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://motion.dev"><img src="docs/logos/motion.svg" width="64" height="64" alt="" /></a><br /><b>Motion</b><br />movement</td>
    <td align="center" valign="top" width="120"><a href="https://recharts.org"><img src="docs/logos/recharts.svg" width="64" height="64" alt="" /></a><br /><b>Recharts</b><br />3</td>
    <td align="center" valign="top" width="120"><a href="https://vitest.dev"><img src="docs/logos/vitest.svg" width="64" height="64" alt="" /></a><br /><b>Vitest</b><br />5</td>
  </tr>
</table>

The bell, the switch, the steps, the folder, the hold button, the ribbon chart and four more moving parts come from
[React Bits](https://reactbits.dev). The headline and the glowing dots of the front page follow the free parts of
[Aceternity UI](https://ui.aceternity.com). Faces are drawn by [DiceBear](https://www.dicebear.com), numbers roll with
[NumberFlow](https://number-flow.barvian.me), cards are dragged with [dnd kit](https://dndkit.com).

**Back end**, in `backend/`. One program, no microservices.

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://www.rust-lang.org"><img src="docs/logos/rust.svg" width="64" height="64" alt="" /></a><br /><b>Rust</b><br />edition 2024</td>
    <td align="center" valign="top" width="120"><a href="https://github.com/tokio-rs/axum"><img src="docs/logos/axum.svg" width="64" height="64" alt="" /></a><br /><b>Axum</b><br />0.8, one server</td>
    <td align="center" valign="top" width="120"><a href="https://www.sea-ql.org/SeaORM"><img src="docs/logos/seaorm.svg" width="64" height="64" alt="" /></a><br /><b>SeaORM</b><br />2</td>
    <td align="center" valign="top" width="120"><a href="https://www.postgresql.org"><img src="docs/logos/postgresql.svg" width="64" height="64" alt="" /></a><br /><b>PostgreSQL</b><br />18</td>
  </tr>
</table>

**Running it**, in `k8s/`

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://www.docker.com"><img src="docs/logos/docker.svg" width="64" height="64" alt="" /></a><br /><b>Docker</b><br />two images</td>
    <td align="center" valign="top" width="120"><a href="https://kubernetes.io"><img src="docs/logos/kubernetes.svg" width="64" height="64" alt="" /></a><br /><b>Kubernetes</b><br />1.36, with kind</td>
  </tr>
</table>

## Start it

You need Docker and `kubectl`. The script fetches [kind](https://kind.sigs.k8s.io), which makes a cluster inside Docker.

```bash
bash k8s/run.sh up
```

The first time takes some minutes. Then open **http://localhost:3600** and press “Try it with a sample company”, or sign in:

| Email | Password | Who |
| --- | --- | --- |
| `nadia@hushwood.test` | `quarterdeck-demo` | Head of sales, may change everything |
| `tomas@hushwood.test` | `quarterdeck-demo` | Sales rep, changes only their own deals |

`amina@`, `jonas@`, `priya@`, `leo@` and `grace@hushwood.test` are sales reps with the same password.

The sample company is made around the day of the first start. When it looks old, sign in as Nadia, press the face at the top right
and choose “Start the sample again”.

| Command | What it does |
| --- | --- |
| `bash k8s/run.sh update` | Build again and roll out. Add `backend` or `frontend` for one of them. |
| `bash k8s/run.sh status` | Show the deployments, services, pods and the disk. |
| `bash k8s/run.sh down` | Remove the cluster, with the database in it. |

## Kubernetes

Everything is plain YAML, in one folder for each kind of thing:

```
k8s/
├── namespace.yaml        the room everything lives in
├── deployment/           what runs: backend (2 pods), frontend (2 pods), database (1 pod), headlamp (1 pod)
├── service/              how it is reached: frontend on port 3600, headlamp on 3610, the others only inside
├── config/               settings, an example of the secret, and what Headlamp may look at
├── storage/              the disk of the database
├── cluster/kind.yaml     the cluster on this computer
└── run.sh                does all the steps
```

```
browser ──> service/frontend :3600 ──> Next.js (2 pods) ──/api──> service/backend :5200 ──> Axum (2 pods) ──> service/database :5432 ──> PostgreSQL
```

See the cluster in the browser at **http://localhost:3610**. The page is [Headlamp](https://headlamp.dev), made by the Kubernetes
project. It shows deployments, services, pods, their logs and a map of how they hang together. It has no sign-in, because it can
only look, never change anything, and it cannot read the secrets.

![The map of the cluster in Headlamp](docs/screens/cluster.webp)

Or look at it with `kubectl`:

```bash
kubectl config use-context kind-quarterdeck     # run.sh has set the namespace, so -n quarterdeck can be left out

kubectl get all                                 # deployments, services and pods together
kubectl get deployments
kubectl get services
kubectl get pods -o wide
kubectl get pods --watch                        # stop with Ctrl C

kubectl describe deployment backend
kubectl describe pod -l app=backend             # the reason, when a pod does not start
kubectl logs -f deployment/backend
kubectl get events --sort-by=.lastTimestamp

kubectl scale deployment/backend --replicas=3
kubectl rollout status deployment/backend
kubectl rollout restart deployment/backend
kubectl rollout undo deployment/backend         # back to the version before

kubectl port-forward service/backend 5200:5200  # then: curl localhost:5200/api/health
kubectl exec -it deployment/database -- psql -U quarterdeck quarterdeck
```

Without the script, in a cluster you have already (Docker Desktop has one):

```bash
docker build -t quarterdeck-backend:dev backend
docker build -t quarterdeck-frontend:dev frontend
kubectl apply -f k8s/namespace.yaml
kubectl create secret generic secrets -n quarterdeck \
  --from-literal=DB_PASSWORD="$(openssl rand -hex 24)" --from-literal=DEMO_PASSWORD=quarterdeck-demo
kubectl apply -f k8s/config/settings.yaml -f k8s/config/headlamp.yaml -f k8s/storage -f k8s/service -f k8s/deployment
```

There the front end is on http://localhost:30360 and Headlamp on http://localhost:30361. In a cluster you share with others, leave
the three `headlamp.yaml` files out: everybody who reaches the page could look at the whole cluster. The cluster must see the images of your Docker: a cluster of several nodes needs
a registry, or `kind load docker-image`.

## Without Kubernetes

For work on the code. You need a current stable Rust, Node.js 24 and Docker.

```bash
docker run -d --name quarterdeck-dev-db -p 127.0.0.1:5455:5432 \
  -e POSTGRES_USER=quarterdeck -e POSTGRES_PASSWORD=dev-only -e POSTGRES_DB=quarterdeck postgres:18-alpine

cd backend && DEMO_PASSWORD=quarterdeck-demo \
  DATABASE_URL=postgres://quarterdeck:dev-only@127.0.0.1:5455/quarterdeck cargo run

cd frontend && npm ci && npm run dev -- -p 3601   # in a second terminal, then http://localhost:3601
```

Checks:

```bash
(cd backend && cargo fmt --check && cargo clippy --all-targets -- -D warnings)
(cd backend && DATABASE_URL=postgres://quarterdeck:dev-only@127.0.0.1:5455/quarterdeck cargo test)
(cd frontend && npm run check)   # lint, types and tests
```

The tests of the web API make a database of their own and remove it. Without `DATABASE_URL` they are skipped.

## The code

```
backend/src/
├── core/          the rules without a database: money, quarters, forecast, commission
├── entities/      the tables, for SeaORM
├── migrations/    how the tables are made
├── routes/        the web API, one file for each view
├── paper/         papers as data, and as PDF
├── live.rs        news to the browsers, through LISTEN and NOTIFY of PostgreSQL
├── seed.rs        the sample company
└── tests.rs       the whole API against an empty database

frontend/src/
├── app/           addresses, colours for day and night, the drawn faces
├── components/    small parts; ui/ is shadcn, bits/ is React Bits, aceternity/ is after Aceternity UI
├── features/      one folder for each view
├── lib/           money, days and words; types.ts is written by the back end
└── store/         RTK Query
```

Money is counted in whole cents, on the server. A rep can give up to 10% off, a manager up to 30%. The server checks this again,
whatever the page allows.
