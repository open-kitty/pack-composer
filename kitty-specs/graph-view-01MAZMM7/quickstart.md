# How to check the finished work

With a running Charter that holds Open Packs, an activation with `java-jenny` selected with cascade, and Pack Composer started:

1. Open the activation, then "Relations". Every node is listed by kind. Below each directive's id stands its title. Type `034`; one directive stays. Type `test-first dev`; the same one stays.
2. Choose `DIRECTIVE_034`. The heading has the focus. `java-jenny` is among "What points at it", under `requires`.
3. Choose `java-jenny`, then go Back. `DIRECTIVE_034` is chosen again and the heading has the focus.
4. "Open artefact", then "Relations" there. You are back at the same node.
5. Follow "All it refers to, in its pack" from `java-jenny`: `implementer-ivan`, which is not in force, is listed there and not in the relations.
6. Do 1 to 4 with the keyboard alone, in the dark theme, and at 320 pixels.
7. Open an activation id that does not exist with `/relations`: Charter's refusal is shown. Stop Charter and choose "Read again": unavailable, not empty.
8. Open the offering, choose "Picture", then `planning-analysis`. It depends on 2 packs and is needed by 3.

Automatic checks: `ng test`, `node --test` in `host/`, and `npm run test:a11y -- --trace off` in `web-ui/`.
