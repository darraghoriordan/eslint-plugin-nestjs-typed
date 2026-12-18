### Rule: validation-pipe-should-use-forbid-unknown

Set `forbidUnknownValues` to `true` in a literal options object passed to `new ValidationPipe()`. The rule also checks object literals declared with `: ValidationPipeOptions`, `as ValidationPipeOptions` or `satisfies ValidationPipeOptions`. It skips spreads, computed keys and dynamic options.

e.g. this PASSES because the property is set

```ts
const validationPipeB = new ValidationPipe({
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
});
```

this FAILS because property is not set

```ts
const validationPipeB = new ValidationPipe({
    forbidNonWhitelisted: true,
});
```

this FAILS because property is set to false

```ts
const validationPipeB = new ValidationPipe({
    forbidUnknownValues: false,
});
```

Calls without an options object are outside the scope of this rule.

```ts
const validationPipeB = new ValidationPipe();
```
