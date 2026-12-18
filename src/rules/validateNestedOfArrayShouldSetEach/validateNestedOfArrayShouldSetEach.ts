import {createRule} from "../../utils/createRule.js";
import {requiredArrayFlag} from "../../utils/arrayDecorator.js";

const rule = createRule<
    [],
    "shouldSetEachPropertyTrue" | "shouldSetEachPropertyFalse"
>({
    name: "validate-nested-of-array-should-set-each",
    meta: {
        docs: {
            description:
                "If you set ValidateNested() on an array, you should set {each: true} in the options",
        },
        messages: {
            shouldSetEachPropertyTrue: `ValidateNested should have {each: true} when used on an array`,
            shouldSetEachPropertyFalse: `ValidateNested should not have {each: true} when used on non-arrays. Note: If this is a custom array class please ignore this suggestion, you should validate each in that case.`,
        },
        schema: [],
        hasSuggestions: false,
        type: "suggestion",
    },

    create(context) {
        return {
            PropertyDefinition(node) {
                const shouldSetFlag = requiredArrayFlag(
                    node,
                    context.sourceCode.parserServices,
                    ["ValidateNested"],
                    "each"
                );
                if (shouldSetFlag !== undefined)
                    context.report({
                        node,
                        messageId: shouldSetFlag
                            ? "shouldSetEachPropertyTrue"
                            : "shouldSetEachPropertyFalse",
                    });
            },
        };
    },
});

export default rule;
