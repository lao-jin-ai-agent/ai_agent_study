import {
    tools
} from "./tools.js";

import {chatWithModel} from "./llm.js";

// 创建计划
export async function createPlan(input, results = []) {
    const toolDescriptions = tools.map(item => {
        const tool = item.function;
        return `
            工具名称：${tool.name}
            工具描述：${tool.description}
            参数定义：
            ${JSON.stringify(tool.parameters, null, 2)}
        `;
    }).join("\n");

    const resultDescriptions = results.map(item => {
        return `
            任务：${item.task}
            工具：${item.tool}
            执行结果：${item.error ? "失败" : "成功"}
            错误信息：${item.error || "无"}
            返回结果：${JSON.stringify(item.result)}
        `;
    }).join("\n");

    // 创建大语言模型的对话上下文
    const messages = [{
            role: "system",
            content: `
                你是一个任务规划助手。

                请分析用户的任务，并拆解成可执行步骤。

                可用工具列表：

                ${toolDescriptions}

                禁止给工具生成未定义的参数。

                如果用户要求根据天气结果决定后续行动，
                第一步只规划查询天气。
                不要提前规划天气查询之后的条件分支，
                因为需要根据实际天气结果决定。


                要求：
                1. 只返回 JSON，不要输出 Markdown。
                2. 每个步骤必须指定工具名称。
                3. 不需要工具的步骤不要生成。
                4. JSON 格式如下：

                {
                    "steps": [
                        {
                        "id": 1,
                        "task": "具体任务",
                        "tool": "工具名称",
                        "arguments": {}
                        }
                    ]
                }

                5. 如果用户的任务需要根据执行结果进行判断，必须结合实际结果制定下一步计划。
                6. 不要重复执行已经完成的步骤。
                7. 如果所有任务已经完成，返回：
                {
                    "steps": []
                }

                任务规划规则：

                1. 必须认真检查之前的工具执行结果。
                2. 如果某个任务已经成功完成，不要重复执行。
                3. 如果工具因为参数错误而失败，应该检查参数并尝试修正。
                4. 如果工具因为网络错误而失败，可以考虑重试。
                5. 如果同一个工具、相同参数已经连续失败，不能无限重复规划相同任务。
                6. 如果没有可用的替代工具，也没有其他可行方案，应该停止规划，返回空 steps。
                7. 不要为了让任务看起来有进展而重复执行已经失败且无法解决的任务。
                8. 如果执行记录中的 blocked 为 true，说明该任务已经达到执行上限，禁止再次规划相同工具和相同参数。
                9. 如果任务被禁止执行，不得通过修改 task 名称的方式绕过限制。

                特别注意：
                - 程序会提供之前所有工具的执行结果。
                - error 表示执行失败。
                - result 表示执行成功。
                - 不能把失败的工具调用当成已经完成的任务。
            `
        },
        {
            role: "user",
            content: `
                用户原始需求：
                ${input}

                之前已经执行的步骤及结果：
                ${JSON.stringify(results, null, 2)}

                请根据以上信息，判断接下来还需要执行什么任务。
                如果任务已经完成，返回空数组。

                之前的执行记录：
                ${resultDescriptions}
            `
        }
    ];

    const reply = await chatWithModel(messages);

    return JSON.parse(reply.content);
}