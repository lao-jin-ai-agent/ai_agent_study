// 工具列表
export const tools = [{
    type: "function",
    function: {
        name: "getCityWeather",
        description: "查询指定城市的天气",
        parameters: {
            type: "string",
            description: "城市名称",
            required: true
        }
    }
}];


// 自定义错误类
export class ToolError extends Error {
    constructor(message, type) {
        super(message);
        this.name = "ToolError";
        this.type = type;
    }
}

// 获取城市天气
export async function getCityWeather(cityName) {
    if (!cityName) {
        throw new ToolError(
            "必须传入城市名称",
            "INVALID_ARGUMENT"
        );
    }

    const url = new URL("https://uapis.cn/api/v1/misc/weather");
    url.searchParams.set("city", cityName);

    const resp = await fetch(url, {
        method: "GET",
        headers: {
            Accept: "application/json"
        },
        signal: AbortSignal.timeout(10e3),
    });

    if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`uapis ${resp.status}: ${text.slice(0, 200)}`);
    }

    return resp.json();
}