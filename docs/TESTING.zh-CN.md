# 测试与验收

## 本地检查

需要 Node.js 22.13 或更新版本：

```bash
npm test
npm run check
```

## 首版验收清单

- [ ] DSH 可加载 npm 包并识别插件入口。
- [ ] 工具列表出现 `ai_hitrate_prepare`、`ai_hitrate_verify`、`ai_hitrate_models`、`ai_hitrate_metrics`。
- [ ] 准备工具能区分代码、数学、研究、实时信息、推理和通用任务。
- [ ] 无 LLM provider 时，模型目录工具返回明确的不可用状态。
- [ ] 设置页能保存开关、策略和语言选项。
- [ ] 错误记录器能导出 JSON。
- [ ] GitHub Actions 的 Node.js 22 测试通过。

## 指标解释

`ai_hitrate_metrics` 统计的是本插件工具被调用次数及意图分布。它不是回答准确率、API 成功率或模型命中率。要测量真实命中率，必须定义评测数据集、成功标准、请求/响应采集与人工或程序化评分。
