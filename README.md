# NostrKey browser extension: source code

This is the source code of the NostrKey browser extension, published for each
release. NostrKey holds your Nostr keys and signs for websites (NIP-07) without
handing your keys to them.

This copy matches **version 1.8.8**, the version in the stores.

- Website: https://nostrkey.com
- Chrome: https://chromewebstore.google.com/detail/nostrkey/cggakcmbihnpmcddkkfmoglgaocnmaop
- Firefox: https://addons.mozilla.org/en-US/firefox/addon/nostrkey/
- Safari (iPhone, iPad and Mac): https://apps.apple.com/app/nostrkey-web-extension/id6759624317

## Build it yourself

See [BUILD-INSTRUCTIONS.md](BUILD-INSTRUCTIONS.md). In short, with Node.js:

```
npm ci
npm run build:all:prod
```

The Chrome and Firefox builds land in `distros/`.

## Reporting a problem

Open an issue on this repository. For a security problem, please email
security@humanjava.com instead of opening a public issue.

## Licence

MIT. See [LICENSE](LICENSE).


---

## Support

☕ If this project saved you time or taught you something, you can [buy me a coffee](https://buymeacoffee.com/vveerrgg). Built and shared freely by [@vveerrgg](https://github.com/vveerrgg).
