import "dotenv/config";
import readline from "node:readline";

import {
    chatWithModel
} from "./llm.js";

import {
    createPlan
} from "./planner.js";

import {
    getCityWeather
} from "./tools.js";

// 创建命令行
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Agent 核心执行函数
async function runAgent(input) {
    // 保存所有工具执行结果
    const results = [];

    // 记录每个工具已经执行的次数
    const executionCounts = {};

    // 重试次数
    const retryNum = 5;
    for (let i = 0; i < retryNum; i++) {
        // 根据用户需求和之前的执行结果制定计划
        const plan = await createPlan(input, results);

        console.log("Agent 制定的任务计划：", JSON.stringify(plan, null, 2));

        // 如果没有后续任务，说明计划已经完成
        if (!plan.steps || plan.steps.length === 0) break;

        // 执行当前计划
        for (const step of plan.steps) {
            console.log(`正在执行步骤 ${step.id}：${step.task}`);
            // 为当前工具生成唯一标识
            const taskKey = `${step.tool}_${JSON.stringify(step.arguments)}`;
            // 获取该工具已经执行的次数
            const executedCount = executionCounts[taskKey] || 0;

            // 整个 Agent 生命周期内，同一工具最多执行 3 次
            const maxRetries = 3;
            if (executedCount >= maxRetries) {
                console.log("[跳过执行] 该任务已经达到最大执行次数");
                results.push({
                    id: step.id,
                    task: step.task,
                    tool: step.tool,
                    error: "该任务已经达到最大执行次数"
                });
                continue;
            }

            let result = null;
            let errorMessage = null;
            for (let attempt = 1; attempt <= maxRetries; attempt++) {
                console.log(`第 ${attempt} 次尝试执行工具...`);
                executionCounts[taskKey] = (executionCounts[taskKey] || 0) + 1;

                try {
                    result = await getCityWeather(step.arguments.city);

                    console.log("[执行成功]", result);

                    // 执行成功，结束重试循环
                    break;
                    
                } catch (error) {
                    errorMessage = error.message;

                    console.log("[执行失败]", errorMessage);
                    console.log("[错误类型]", error.type || "UNKNOWN_ERROR");

                    // 这些错误类型不重试
                    if (["DEEPSEEK_API_KEY", "INVALID_ARGUMENT", "UNKNOWN_TOOL"].includes(error.type)) break;

                    // 其他错误：根据剩余重试次数决定
                    if (attempt < maxRetries) {
                        console.log(`[准备重试] ${attempt}/${maxRetries}，即将进行下一次尝试。`);
                    } else {
                        console.log(`[停止重试] 已达到最大尝试次数：${maxRetries}。`);
                    }
                }
            }

            // 保存最终执行结果
            results.push({
                id: step.id,
                task: step.task,
                tool: step.tool,
                arguments: step.arguments,
                result,
                error: errorMessage,
                blocked: executionCounts[taskKey] >= 3
            });
        }
    }

    // 汇总最终结果
    const messages = [{
            role: "system",
            content: "你是一个智能助手，请根据任务执行结果回答用户，不要编造结果。"
        },
        {
            role: "user",
            content: `
                用户原始需求：
                ${input}

                任务执行结果：
                ${JSON.stringify(results, null, 2)}

                请根据以上信息回答用户。
            `
        }
    ];

    const reply = await chatWithModel(messages);

    return reply.content;
}


/**
 * 命令行交互
 * input 在命令行输入的内容
 * */
function chat() {
    rl.question("\n你：", async (input) => {
        const text = input.trim();

        if (!text) {
            chat();
            return;
        }

        if (text.toLowerCase() === "exit") {
            console.log("\nAgent 已退出。");
            rl.close();
            return;
        }

        try {
            const answer = await runAgent(text);

            console.log("[结果] Agent：", answer);
        } catch (error) {
            console.error("执行失败：", error.message);
        }

        chat();
    })
}

console.log("==========================");
console.log(" weather_agent ");
console.log("==========================");
console.log("输入 exit 退出程序");

chat();