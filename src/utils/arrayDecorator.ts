import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";
import type {ParserServices} from "@typescript-eslint/parser";
import {typedTokenHelpers} from "./typedTokenHelpers.js";
import {findProperty} from "./ast.js";

function isArraySyntax(type: TSESTree.TypeNode): boolean {
    switch (type.type) {
        case AST_NODE_TYPES.TSArrayType:
        case AST_NODE_TYPES.TSTupleType:
            return true;
        case AST_NODE_TYPES.TSTypeOperator:
            return (
                type.operator === "readonly" &&
                !!type.typeAnnotation &&
                isArraySyntax(type.typeAnnotation)
            );
        case AST_NODE_TYPES.TSTypeReference:
            return (
                type.typeName.type === AST_NODE_TYPES.Identifier &&
                ["Array", "ReadonlyArray"].includes(type.typeName.name)
            );
        case AST_NODE_TYPES.TSUnionType: {
            const members = type.types.filter(
                (t) =>
                    t.type !== AST_NODE_TYPES.TSNullKeyword &&
                    t.type !== AST_NODE_TYPES.TSUndefinedKeyword
            );
            return members.length > 0 && members.every(isArraySyntax);
        }
        default:
            return false;
    }
}

// Return the expected flag only when a statically known value needs changing.
export function requiredArrayFlag(
    node: TSESTree.PropertyDefinition,
    services: Partial<ParserServices> | undefined,
    decorators: string[],
    flag: string
): boolean | undefined {
    const expression = typedTokenHelpers.getDecoratorsNamed(node, decorators)[0]
        ?.expression;
    if (expression?.type !== AST_NODE_TYPES.CallExpression) return;
    const options = expression.arguments[0];
    if (
        options &&
        (options.type !== AST_NODE_TYPES.ObjectExpression ||
            options.properties.some(
                (property) =>
                    property.type === AST_NODE_TYPES.SpreadElement ||
                    property.computed
            ))
    )
        return;
    const value = options && findProperty(options, flag)?.value;
    if (value && value.type !== AST_NODE_TYPES.Literal) return;
    const annotation = node.typeAnnotation?.typeAnnotation;
    let isArray = !!annotation && isArraySyntax(annotation);
    if (!isArray && services?.program && services.getTypeAtLocation) {
        const checker = services.program.getTypeChecker();
        const type = checker.getNonNullableType(
            services.getTypeAtLocation(node)
        );
        const members = type.isUnion() ? type.types : [type];
        const arrays = members.filter(
            (member) =>
                checker.isArrayType(member) || checker.isTupleType(member)
        );
        if (arrays.length > 0 && arrays.length !== members.length) return;
        isArray = arrays.length > 0;
    }
    return isArray !== (value?.value === true) ? isArray : undefined;
}
