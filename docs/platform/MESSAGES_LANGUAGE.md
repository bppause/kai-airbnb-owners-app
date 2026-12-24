# Messages in the user's language

Everything the app says to a person is in the language they chose with the
language switch (`kai_lang`: `es-CO` default, or `en`). That includes
server errors.

## Server errors and messages

- The app sends its language on every request: `X-App-Lang` in
  `client/src/core/api.js` (`setApiLang`). The main app sets it from its
  language switch. The cleaning-service pages (`SharedInventoryView`,
  `CleanerHubView`) set it from their own switch.
- `server/core/messages.js` holds every message a user can see, in both
  languages (`[spanish, english]`). `localizeResponses`, mounted once on
  `/api` in `server/index.js` before every router, rewrites the `error` and
  `message` of each JSON answer into the request's language. Route code
  keeps writing its message in either language.
- `{a}`, `{b}`, `{c}` stand for the variable parts (apartment numbers,
  names, limits) and are carried across. They are translated too when they
  are themselves a known message (`Row {a}: {b}`). The most specific
  message is tried first.
- A message not in the table passes through unchanged. **When you add a
  user-facing error, add its pair to the table.**

## App messages

Toasts and prompts in `App.jsx` use `L(spanish, english)`. Admin screens use
`lt(lang, spanish)` with the English in `client/src/core/i18n/en.json`
(`translate`).

## Emails and in-app alerts

Co-owner emails and alerts use the recipient's saved language
(`app_users.language_preference`, read by `server/core/user-lang.js`).
When nobody has saved one, they are written in both languages, Spanish
first.
