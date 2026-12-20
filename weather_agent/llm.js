import {
    ToolError
} from "./tools.js";

const API_URL = "https://api.deepseek.com/chat/completions";
// 配置在.env文件内的配置，详情到use.md内查看
const API_KEY = process.env.DEEPSEEK_API_KEY;
const MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";

export async function chatWithModel(messages, tools = []) {
    if (!API_KEY) {
        throw new ToolError("未配置 DEEPSEEK_API_KEY", "DEEPSEEK_API_KEY");
    }

    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: MODEL,
            messages,
            tools: tools.length ? tools : undefined,
            tool_choice: tools.length ? "auto" : undefined,
            temperature: 0.7,
            stream: false
        })
    });
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            `DeepSeek API 请求失败：${response.status}\n${errorText}`
        );
    }
    const data = await response.json();
    const message = data.choices?. [0]?.message;
    if (!message) {
        throw new Error("模型没有返回有效消息");
    }

    // 返回完整消息，而不是只返回 content
    return message;

}