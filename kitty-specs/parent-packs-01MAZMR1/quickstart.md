# Quickstart: check it against a real Charter

Needs Java 25 and Charter `service-v0.1.0-rc.10`. Build the web UI as the README says under "Running locally".

## Start

Charter, in a working directory of its own. For an empty root, stop it and use a new directory name.

```bash
(umask 077 && openssl rand -hex 32 > charter.token)
CHARTER_TOKEN="$(cat charter.token)" java -jar spec-kitty-charter-service-0.1.0-rc.10.jar \
  --configRootLocation="$PWD/charter" --server.port=18080 \
  --charter.registration.enabled=true \
  --charter.pack-sources.https.enabled=true \
  --charter.pack-sources.https.allowed-hosts=github.com,release-assets.githubusercontent.com
```

The host, from the repository root. Restart it to change the release.

```bash
CHARTER_TOKEN_FILE=<path to charter.token> OPEN_PACKS_RELEASE=v0.4.0 node host/src/main.mjs
```

v0.4.0, because Charter rc.10 refuses the `foundation` of v0.5.0 and v0.6.0.

To register a pack behind the page's back, with its archive downloaded from the release:

```bash
curl -X PUT http://127.0.0.1:18080/api/v1/packs/writing \
  -H "Authorization: Bearer $(cat charter.token)" -H 'If-None-Match: *' \
  -H 'Content-Type: application/gzip' --data-binary @writing-v0.4.0.tar.gz
```

## Check

1. **Whole run.** Empty root. Press "Register with 5 others…" on `event-driven` and agree. Six packs read `succeeded`; the offering lists them.
2. **Refused at once.** Empty root, release v0.6.0, the same. It stops at `foundation` with `validation_failed`; nothing is held.
3. **Changed meanwhile.** Empty root, v0.4.0, `foundation` registered. Open the list for `event-driven`, then register `writing` with the command above, wait until it has succeeded, and agree. (Opening the list is the moment that counts; doing it while `testing` runs works too, but leaves about a second.) If the page has not read again, the run registers `testing` and stops at `writing` with `412`. `writing` is the other one's, untouched.
4. **Held but not fitting.** `foundation` of v0.4.0 held, release v0.6.0. Press "Register with 1 other…" on `python`. The list shows 4.0.0 beside `==5.1.0` and `>=5.0,<6`. Agree: it stops at `testing` with `pack_dependency_out_of_range`.
5. **Own pack.** v0.4.0, `foundation` held. Upload the pack below. `testing` is named; the other id is "not in Open Packs v0.4.0".
6. **Charter stops.** Stop Charter during a run. The pack in hand reads "no answer", those after it "not sent".

The pack for step 5 is a `.tar.gz` with one folder `acme`, holding `pack.yaml` and one directive.

```yaml
# acme/pack.yaml
schema_version: "2.0"
pack_id: 01M4P01D5TWB5FKZGNNQG3943R
pack_version: 1.0.0
parent_pack: null
name: acme
depends_on:
  - pack_id: 01M75PCTC6HS38NX8HJGT26VTP
    range: '>=4.0,<5'
  - pack_id: 01M4P01D5TWB5FKZGNNQG3943Q
    range: '>=1.0'
```

```yaml
# acme/directives/ACME_1.directive.yaml
schema_version: '1.0'
id: ACME_1
title: A rule
intent: A rule
enforcement: advisory
```

What Charter answers in steps 1 to 5 was recorded from the real service (`research.md`). All six steps were then done with the finished page, the real host, Charter rc.10 and the archives of the real release: every request was create-only, `writing` in step 3 stayed the other one's, and going on from the new list registered the three packs that were left.
