import {findProperty} from "../../utils/ast.js";
import {ESLintUtils, TSESTree} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";
import {typedTokenHelpers} from "../../utils/typedTokenHelpers.js";
import {EnumTestResultModel} from "./enumTestResultModel.js";

const noChangesRequiredResult: EnumTestResultModel = {
    needsEnumAdded: false,
    needsEnumNameAdded: false,
    needsEnumNameToMatchEnumType: false,
    needsTypeRemoved: false,
};

function checkEnumOptions(decorator: TSESTree.Decorator): EnumTestResultModel {
    const call = decorator.expression;
    if (call.type !== TSESTree.AST_NODE_TYPES.CallExpression)
        return noChangesRequiredResult;
    const options = call.arguments[0];
    if (
        options &&
        (options.type !== TSESTree.AST_NODE_TYPES.ObjectExpression ||
            options.properties.some(
                (p) => p.type === TSESTree.AST_NODE_TYPES.SpreadElement
            ))
    )
        return noChangesRequiredResult;
    const enumProperty = options && findProperty(options, "enum");
    const enumNameProperty = options && findProperty(options, "enumName");
    const hasTypeProperty = !!options && !!findProperty(options, "type");
    return {
        needsEnumAdded: enumProperty === undefined,
        needsEnumNameAdded: enumNameProperty === undefined,
        needsEnumNameToMatchEnumType: needsEnumNameMatchingEnumType(
            enumNameProperty,
            enumProperty
        ),
        needsTypeRemoved: hasTypeProperty,
    };
}

export const needsEnumNameMatchingEnumType = (
    enumNameProperty: TSESTree.Property | undefined,
    enumProperty: TSESTree.Property | undefined
): boolean => {
    // if enum props aren't specified we don't care about this scenario
    if (enumNameProperty === undefined || enumProperty === undefined) {
        return false;
    }

    const isEnumNameMatchingEnumType =
        (enumNameProperty.value as TSESTree.Literal).value ===
        (enumProperty.value as TSESTree.Identifier)?.name;

    return !isEnumNameMatchingEnumType;
};

const rule = createRule<
    [],
    | "needsEnumAdded"
    | "needsEnumNameAdded"
    | "needsTypeRemoved"
    | "enumNameShouldMatchType"
>({
    name: "api-enum-property-best-practices",
    meta: {
        docs: {
            description:
                "Enums should use the best practices for api documentation",
        },
        messages: {
            needsEnumAdded: `Enum properties should specify an enum`,
            needsEnumNameAdded: `Properties with enum should also specify an enumName property to keep generated models clean`,
            needsTypeRemoved: `Properties with enum should not specify a type property`,
            enumNameShouldMatchType: `The enumName should match the enum type provided`,
        },
        schema: [],
        hasSuggestions: false,
        type: "suggestion",
    },

    create(context) {
        //const globalScope = context.getScope();
        const parserServices = ESLintUtils.getParserServices(context);
        const typeChecker = parserServices.program.getTypeChecker();

        return {
            PropertyDefinition(node): void {
                const decorator = typedTokenHelpers.getDecoratorsNamed(node, [
                    "ApiPropertyOptional",
                    "ApiProperty",
                ])[0];
                if (!decorator) return;
                const mappedNode =
                    parserServices.esTreeNodeToTSNodeMap.get(node);
                const objectType = typeChecker.getTypeAtLocation(mappedNode);
                const isEnumType = typedTokenHelpers.isEnumType(objectType);

                if (!isEnumType) return;
                const result = checkEnumOptions(decorator);
                if (result.needsEnumAdded) {
                    context.report({
                        node: node,
                        messageId: "needsEnumAdded",
                    });
                }
                if (result.needsEnumNameAdded) {
                    context.report({
                        node: node,
                        messageId: "needsEnumNameAdded",
                    });
                }
                if (result.needsTypeRemoved) {
                    context.report({
                        node: node,
                        messageId: "needsTypeRemoved",
                    });
                }
                if (result.needsEnumNameToMatchEnumType) {
                    context.report({
                        node: node,
                        messageId: "enumNameShouldMatchType",
                    });
                }
            },
        };
    },
});

export default rule;
