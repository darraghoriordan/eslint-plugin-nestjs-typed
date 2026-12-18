import ts from "typescript";
import fs from "node:fs";
import type {TSESTree} from "@typescript-eslint/utils";
import {FileEnumerator} from "../files/customFileEnumeratorWrapper.js";
import type {NestProvidedInjectablesMap} from "./models/NestProvidedInjectablesMap.js";
import mapper from "./nestProvidedInjectableMapper.js";

type Kind = "controllers" | "providers";
const kinds = ["controllers", "providers"] as const;

// When both sides are part of the typed project, distinguish same-named
// services imported from different files. Fall back to names for unresolved imports.
function matchesDeclaration(
    program: ts.Program,
    registration: string,
    target: string,
    name: string
): boolean {
    const source = program.getSourceFile(registration);
    if (!source || registration === target) return true;
    for (const statement of source.statements) {
        if (!ts.isImportDeclaration(statement)) continue;
        const clause = statement.importClause;
        const bindings = clause?.namedBindings;
        const local =
            clause?.name?.text === name
                ? clause.name
                : bindings && ts.isNamedImports(bindings)
                  ? bindings.elements.find(
                        (specifier) =>
                            (specifier.propertyName ?? specifier.name).text ===
                            name
                    )?.name
                  : undefined;
        if (!local) continue;
        const checker = program.getTypeChecker();
        const symbol = checker.getSymbolAtLocation(local);
        if (!symbol || !(symbol.flags & ts.SymbolFlags.Alias)) continue;
        const declaration = checker.getAliasedSymbol(symbol).valueDeclaration;
        if (declaration && ts.isClassDeclaration(declaration))
            return (
                declaration.getSourceFile() === program.getSourceFile(target)
            );
    }
    return true;
}

function revision(filename: string): string | undefined {
    try {
        const stat = fs.statSync(filename, {throwIfNoEntry: false});
        return stat && [stat.ino, stat.mtimeMs, stat.size].join("/");
    } catch {
        // A stat error other than ENOENT still needs the guarded read in scanFile.
        return "unavailable";
    }
}

// Per configuration, retain only registrations and file revisions, never ASTs.
export class RegistrationIndex {
    private readonly ByName = {
        controllers: new Map<string, Set<string>>(),
        providers: new Map<string, Set<string>>(),
    };
    private readonly Files = new Map<
        string,
        {
            revision: string | undefined;
            mapping: NestProvidedInjectablesMap | null | undefined;
        }
    >();
    private readonly Failed = new Set<string>();
    private nextScan = 0;

    constructor(private readonly sources: FileEnumerator) {}

    private replace(
        filename: string,
        mapping: NestProvidedInjectablesMap | null | undefined,
        version: string | undefined
    ) {
        const previous = this.Files.get(filename)?.mapping;
        for (const kind of kinds) {
            const index = this.ByName[kind];
            for (const name of previous?.[kind] ?? []) {
                const locations = index.get(name);
                locations?.delete(filename);
                if (!locations?.size) index.delete(name);
            }
            for (const name of mapping?.[kind] ?? []) {
                const locations = index.get(name) ?? new Set<string>();
                locations.add(filename);
                index.set(name, locations);
            }
        }
        if (mapping === undefined) this.Failed.add(filename);
        else this.Failed.delete(filename);
        this.Files.set(filename, {revision: version, mapping});
    }

    // A linted buffer takes precedence over disk, even before the first lookup.
    update(filename: string, ast: TSESTree.Program) {
        const mapping =
            mapper.mapAllProvidedInjectablesInModuleOrProviderFile(
                ast,
                filename
            )?.[1] ?? null;
        if (
            !mapping &&
            !this.Files.get(filename)?.mapping &&
            !this.Failed.has(filename) &&
            this.nextScan
        )
            return;
        if (!this.sources.includes(filename)) return;
        this.replace(filename, mapping, revision(filename));
    }

    private refresh(filename: string, retryFailed = false) {
        const current = this.Files.get(filename);
        const version = revision(filename);
        if (
            current &&
            current.revision === version &&
            (!retryFailed || current.mapping !== undefined)
        )
            return;
        if (version === undefined) {
            this.replace(filename, null, undefined);
            this.Files.delete(filename);
            return;
        }
        this.replace(filename, mapper.scanFile(filename), version);
    }

    has(
        kind: Kind,
        name: string,
        target: string,
        program?: ts.Program | null
    ): boolean {
        if (Date.now() >= this.nextScan) {
            // Pick up new and externally edited files in long-lived editor processes.
            const paths = new Set(this.sources.enumerateFiles());
            for (const filename of paths) this.refresh(filename, true);
            for (const [filename, entry] of this.Files) {
                if (!paths.has(filename) && entry.revision !== undefined)
                    this.refresh(filename);
            }
            this.nextScan = Date.now() + 5000;
        } else {
            // A removed/edited registration must not satisfy a lookup until the next scan.
            for (const filename of [
                ...(this.ByName[kind].get(name) ?? []),
                ...this.Failed,
            ])
                this.refresh(filename);
        }
        // A missing registration cannot be proven after an incomplete scan.
        if (this.Failed.size > 0) return true;
        const locations = this.ByName[kind].get(name);
        if (!locations) return false;
        if (
            !program ||
            !this.Files.has(target) ||
            !program.getSourceFile(target)
        )
            return true;
        for (const registration of locations) {
            if (matchesDeclaration(program, registration, target, name))
                return true;
        }
        return false;
    }
}
