import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";
import {parse} from "@typescript-eslint/typescript-estree";
import fs from "node:fs";
import {NestProvidedInjectablesMap} from "./models/NestProvidedInjectablesMap.js";
import {collectModule} from "./nestModuleAstParser.js";
import {collectProvider} from "./nestProviderAstParser.js";

const implementsForInjectablesThatAreNotProvided = new Set([
    "CanActivate", //(isAGuard)
    "NestInterceptor", //(isAnInterceptor)
    "PipeTransform", //(isAPipeTransform)
    "NestMiddleware", //(isMiddleware)
]);
const NestProvidedInjectableMapper = {
    scanFile(filename: string): NestProvidedInjectablesMap | null | undefined {
        try {
            const text = fs.readFileSync(filename, "utf8");
            // An identifier may contain unicode escapes. Parse those files conservatively.
            if (
                !text.includes("Module") &&
                !text.includes("provide") &&
                !text.includes("\\u")
            )
                return null;
            const ast = parse(text, {filePath: filename});
            return (
                this.mapAllProvidedInjectablesInModuleOrProviderFile(
                    ast,
                    filename
                )?.[1] ?? null
            );
        } catch {
            // Unreadable or temporarily invalid source makes absence inconclusive.
            return undefined;
        }
    },
    isNestInjectableThatIsNeverProvided(
        node: TSESTree.ClassDeclaration
    ): boolean {
        for (const implementsClass of node.implements || []) {
            if (
                implementsForInjectablesThatAreNotProvided.has(
                    (implementsClass.expression as TSESTree.Identifier).name
                )
            ) {
                return true;
            }
        }

        return false;
    },
    mapAllProvidedInjectablesInModuleOrProviderFile(
        ast: TSESTree.Program,
        path: string
    ): [string, NestProvidedInjectablesMap] | null {
        const result = new NestProvidedInjectablesMap(new Set(), new Set());
        for (const statement of ast.body) {
            const isExported =
                statement.type === AST_NODE_TYPES.ExportNamedDeclaration ||
                statement.type === AST_NODE_TYPES.ExportDefaultDeclaration;
            const declaration = isExported ? statement.declaration : statement;
            if (declaration?.type === AST_NODE_TYPES.ClassDeclaration) {
                collectModule(declaration, result);
            } else if (
                isExported &&
                declaration?.type === AST_NODE_TYPES.VariableDeclaration
            ) {
                for (const variable of declaration.declarations) {
                    const init = variable.init;
                    const value =
                        init?.type === AST_NODE_TYPES.TSSatisfiesExpression ||
                        init?.type === AST_NODE_TYPES.TSAsExpression
                            ? init.expression
                            : init;
                    if (value?.type === AST_NODE_TYPES.ObjectExpression)
                        collectProvider(value, result.providers);
                }
            }
        }
        if (!result.controllers.size && !result.providers.size) return null;
        for (const statement of ast.body) {
            if (statement.type !== AST_NODE_TYPES.ImportDeclaration) continue;
            for (const specifier of statement.specifiers) {
                if (
                    specifier.type !== AST_NODE_TYPES.ImportSpecifier ||
                    specifier.imported.type !== AST_NODE_TYPES.Identifier
                )
                    continue;
                for (const names of [result.providers, result.controllers]) {
                    if (names.delete(specifier.local.name))
                        names.add(specifier.imported.name);
                }
            }
        }
        return [path, result];
    },
};

export default NestProvidedInjectableMapper;
