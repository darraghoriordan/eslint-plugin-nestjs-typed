import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";

export function getPropertiesDefinitions(
    classDeclaration: TSESTree.ClassDeclaration
): TSESTree.PropertyDefinition[] {
    return classDeclaration.body.body.filter(
        (element): element is TSESTree.PropertyDefinition =>
            element.type === AST_NODE_TYPES.PropertyDefinition
    );
}

export function findProperty(
    object: TSESTree.ObjectExpression,
    name: string
): TSESTree.Property | undefined {
    for (const property of object.properties) {
        if (property.type !== AST_NODE_TYPES.Property || property.computed)
            continue;
        const key = property.key;
        if (
            (key.type === AST_NODE_TYPES.Identifier && key.name === name) ||
            (key.type === AST_NODE_TYPES.Literal && key.value === name)
        )
            return property;
    }
    return undefined;
}
