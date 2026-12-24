# Config format

`parse(text)` returns a plain object of sections, each a plain object of keys.

1. Lines end with `\n` or `\r\n`. Blank lines are ignored.
2. A line whose first non-space character is `#` or `;` is a comment.
3. `[name]` opens a section; spaces around the name are trimmed. Opening a section again continues it.
4. `key = value` sets a key. Only the first `=` separates; spaces around key and value are trimmed.
5. Keys before any section belong to the section `""`, which exists only if it has a key.
6. A value in double quotes keeps its inner spaces and supports `\"`, `\\` and `\n`. Any other escape is an error.
7. Unquoted `true` and `false` become booleans. Unquoted decimal integers and decimals, with an optional minus, become numbers. `1e5`, `0x10`, `.5` and `5.` stay strings.
8. An unquoted value ends at ` #` (space and hash); the rest is a comment. After a closing quote only spaces and such a comment may follow.
9. `key[] = value` appends to an array. Using the same key both with and without `[]` in one section is an error.
10. A plain key set twice in one section is an error.
11. `${section.key}` in any value is replaced by that value as a string; `${key}` refers to the same section. References work forwards and backwards. A missing target, an array target or a cycle is an error. `$${` gives a literal `${`. A value that contained a reference stays a string.
12. Every error is an `Error` whose message starts with `line N: `, N counted from 1, where N is the line of the offending key or section. An empty key, an empty section name, a line that is neither, and a missing closing quote are errors.
13. Keys such as `__proto__` are ordinary keys.
