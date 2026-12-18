### Rule: injectable-should-be-provided

An `@Injectable()` class needs at least one provider registration. A `@Controller()` class needs to appear in at least one module's `controllers` array. Multiple registrations are allowed. The rule does not check whether a particular consuming module imports the provider.

The rule checks all module declarations in a file and recognises class identifiers, inline providers such as `{provide: "CACHE", useClass: CacheService}`, and exported provider objects. It uses TypeScript to distinguish classes with the same name when the import resolves in the current project. Otherwise, it matches names.

The first relevant class triggers a scan. In editors, linted changes update the index immediately. New files and other external edits are picked up on a later lookup, at most once every five seconds. If a candidate module cannot be read or parsed, the rule delays reporting missing registrations until the scan succeeds.

Use literal arrays for module metadata. The rule does not follow variables or imported arrays.

```
// This works ok. We assign an array directly to the providers

@Module({
    imports: [],
    providers: [MyProvider],
})
export class ProviderArrayModule {}
```

```
// the rule will not follow this type of assignment with a variable or import to check which providers are in the variable reference.

const providers = [ExampleProviderIncludedInModule];

@Module({
    imports: [],
    providers: providers,
})
export class ProviderArrayModule {}
```

Set `src` to source directories or globs relative to ESLint's working directory. Keep the scope narrow to reduce the first scan. The `filterFromPaths` entries are regular expressions matched against full paths. The recommended preset uses these options.

```ts
    "@darraghor/nestjs-typed/injectable-should-be-provided": [
            "error",
            {
                src: ["src/**/*.ts"],
                filterFromPaths: ["node_modules", ".test.", ".spec."],
            },
        ],
```
