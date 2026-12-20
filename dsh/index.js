/**
 * DSH AI HitRate Booster
 * Advisory-first quality tools for DSH. It does not intercept every chat request
 * or switch the active model unless the host exposes an explicit supported hook.
 */
export const name = 'dsh-ai-hitrate-booster';
export const inject = ['tools', 'llm'];

const EMPTY_SCHEMA = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const OBJECT_OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  presentationMeta: () => ({}),
};

const counters = {
  prepared: 0,
  verified: 0,
  modelInventories: 0,
  errors: 0,
  byIntent: Object.create(null),
  startedAt: new Date().toISOString(),
};

function safeText(value, max = 12000) {
  return String(value ?? '').replace(/\u0000/g, '').slice(0, max);
}

function classifyIntent(question) {
  const q = safeText(question, 6000).toLowerCase();
  if (/\b(code|debug|program|function|typescript|javascript|python|sql|编程|代码|报错|调试|程序)\b/.test(q)) return 'coding';
  if (/\b(math|calculate|equation|proof|integral|derivative|数学|计算|方程|证明|积分|导数)\b/.test(q)) return 'math';
  if (/\b(latest|today|current|news|price|weather|现在|今天|最新|新闻|价格|实时)\b/.test(q)) return 'current_info';
  if (/\b(research|paper|study|citation|source|literature|研究|论文|文献|引用|来源)\b/.test(q)) return 'research';
  if (/\b(compare|analyze|reason|why|trade-?off|分析|比较|推理|为什么|论证)\b/.test(q)) return 'reasoning';
  return 'general';
}

function recommendModel(intent, models) {
  const all = models.flatMap(provider => provider.models.map(model => ({
    provider: provider.provider,
    providerName: provider.providerName,
    id: model.id,
    name: model.name || model.id,
  })));
  if (!all.length) return { status: 'no_models_found', recommendation: null, reason: 'No model inventory is available from the DSH registry.' };
  const patterns = {
    coding: /coder|code|dev|program|qwen.*(2\.5|3)/i,
    math: /math|reason|r1|o1|qwen.*(math|3)/i,
    research: /research|long|sonnet|deepseek|reason|pro/i,
    current_info: /search|web|online|ground|sonar/i,
    reasoning: /reason|r1|thinking|o1|opus|deepseek/i,
    general: /chat|instruct|general|flash|turbo/i,
  };
  const match = all.find(item => patterns[intent]?.test(item.name + ' ' + item.id)) || all[0];
  return {
    status: 'advisory_recommendation',
    recommendation: { provider: match.provider, model: match.id, displayName: match.name },
    reason: 'Heuristic match based on model names only. This is a suggestion; DSH keeps the currently selected model unchanged.',
  };
}

async function readModelInventory(ctx) {
  if (typeof ctx?.llm?.listProviders !== 'function' || typeof ctx?.llm?.listModels !== 'function') {
    return { available: false, providers: [], count: 0, message: 'DSH LLM registry methods are unavailable in this runtime.' };
  }
  const providers = await ctx.llm.listProviders();
  const inventory = await Promise.all(providers.map(async provider => {
    try {
      const models = await ctx.llm.listModels(provider.id);
      return {
        provider: provider.id,
        providerName: provider.name || provider.id,
        models: (Array.isArray(models) ? models : []).map(model => ({
          id: model.id,
          name: model.name || model.id,
          ...(Number.isFinite(model.contextWindow) ? { contextWindow: model.contextWindow } : {}),
        })),
        available: true,
      };
    } catch (error) {
      counters.errors += 1;
      return { provider: provider.id, providerName: provider.name || provider.id, models: [], available: false, error: safeText(error?.message || 'MODEL_DISCOVERY_FAILED', 500) };
    }
  }));
  return { available: true, providers: inventory, count: inventory.reduce((n, item) => n + item.models.length, 0) };
}

function register(ctx, definition) {
  if (typeof ctx?.tools?.register !== 'function') throw new Error('DSH_TOOLS_SERVICE_UNAVAILABLE');
  ctx.tools.register(definition);
}

function buildDeepTaskPlan(question, domain = 'auto', mode = 'deep') {
  const q = safeText(question, 6000);
  const lower = q.toLowerCase();
  const modeling = /3d|cad|model(?:ing|ling)?|mesh|geometry|sculpt|建模|三维|模型|网格|几何|拓扑|贴图|材质|动画/.test(lower);
  const software = /architecture|system design|repository|codebase|refactor|架构|系统设计|仓库|代码库|重构/.test(lower);
  const research = /research|paper|literature|experiment|研究|论文|文献|实验/.test(lower);
  const complex = modeling || software || research || q.length > 900 || /multi.?step|end.?to.?end|完整方案|复杂任务|多步骤|从零开始/.test(lower);
  const selectedDomain = domain === 'auto' ? (modeling ? '3d_modeling' : software ? 'software_engineering' : research ? 'research' : 'general') : domain;
  const phases = selectedDomain === '3d_modeling'
    ? [
        { phase: 'requirements', goal: '明确用途、尺寸/单位、目标平台、风格、格式和验收标准', gate: '需求与约束已确认' },
        { phase: 'reference_and_blockout', goal: '收集参考并建立低细节形体/场景', gate: '比例、轮廓和结构通过检查' },
        { phase: 'geometry', goal: '细化几何、拓扑、法线、尺度与部件关系', gate: '无明显非流形/穿插/比例错误' },
        { phase: 'materials_and_lighting', goal: '制作材质、贴图、灯光与相机', gate: '材质表现和视觉目标一致' },
        { phase: 'validation_and_export', goal: '检查性能、UV、贴图路径、格式和导出结果', gate: '目标软件可重新打开并通过验收' },
      ]
    : selectedDomain === 'software_engineering'
      ? [
          { phase: 'requirements', goal: '拆解目标、用户流程、边界和非功能需求', gate: '验收条件可测试' },
          { phase: 'architecture', goal: '设计模块、接口、数据流和失败处理', gate: '接口与依赖关系明确' },
          { phase: 'implementation', goal: '按最小可验证切片实现', gate: '每个切片有对应测试' },
          { phase: 'integration', goal: '验证模块协作、兼容性和回归风险', gate: '集成测试通过' },
          { phase: 'release_review', goal: '检查安全、性能、文档和部署回滚', gate: '发布清单全部通过' },
        ]
      : selectedDomain === 'research'
        ? [
            { phase: 'question', goal: '定义研究问题、范围和可证伪假设', gate: '问题与指标明确' },
            { phase: 'evidence', goal: '检索原始来源并评估质量、时间和偏倚', gate: '关键结论有可追溯证据' },
            { phase: 'analysis', goal: '区分事实、推断、不确定性并检查替代解释', gate: '分析可复核' },
            { phase: 'synthesis', goal: '综合证据并标注局限与冲突', gate: '结论不超出证据' },
            { phase: 'verification', goal: '复查引用、数字、方法和反例', gate: '引用与关键数据核验完成' },
          ]
        : [
            { phase: 'scope', goal: '明确目标、输入、约束和完成定义', gate: '范围可执行' },
            { phase: 'decompose', goal: '拆成有依赖关系的子任务并排序', gate: '每个子任务有产出' },
            { phase: 'execute', goal: '分阶段完成，每阶段保留可检查结果', gate: '阶段产出符合要求' },
            { phase: 'verify', goal: '用独立检查、反例和边界条件验证', gate: '关键要求逐项通过' },
            { phase: 'deliver', goal: '汇总结果、假设、限制和下一步', gate: '交付物完整且可复现' },
          ];
  const precision = mode === 'precision';
  return {
    taskClass: complex ? 'complex' : 'standard',
    domain: selectedDomain,
    mode: precision ? 'precision' : 'deep',
    phases,
    executionPolicy: {
      workInSmallCheckpoints: true,
      confirmHighImpactAssumptions: true,
      separateFactsFromAssumptions: true,
      verifyEachPhaseBeforeContinuing: true,
      useIndependentFinalReview: true,
      avoidRepeatingCompletedWork: true,
      retrieveExternalEvidenceWhenFreshOrSpecializedFactsAreNeeded: true,
      askBeforeIrreversibleActions: true,
    },
    efficiency: {
      planBeforeExecution: true,
      parallelizeOnlyIndependentSubtasks: true,
      reuseValidatedArtifacts: true,
      stopAndReplanWhenRequirementsChange: true,
      contextManagement: 'Keep a concise decision log, preserve constraints, and summarize completed checkpoints instead of replaying the full history.',
    },
    qualityChecks: selectedDomain === '3d_modeling'
      ? ['尺寸/单位与比例', '几何完整性与拓扑', '法线和部件穿插', 'UV/贴图/材质路径', '目标格式导出与重开验证']
      : ['需求覆盖率', '关键事实/计算/接口核验', '边界条件与反例', '失败路径和安全性', '最终交付可复现性'],
    confidencePolicy: 'Do not invent a numeric hit-rate score. Mark each requirement as verified, uncertain, blocked, or not tested; confidence must follow evidence.',
    limitations: ['This tool provides a task-execution scaffold; it does not force hidden model reasoning or guarantee correctness.', 'Actual 3D geometry creation requires a connected modeling tool/engine; this plan alone does not generate a model.'],
  };
}

export function apply(ctx) {
  if (!ctx?.tools || typeof ctx.tools.register !== 'function') {
    console.error('[dsh-ai-hitrate-booster] DSH tools service unavailable; no tools registered.');
    return;
  }

  register(ctx, {
    name: 'ai_hitrate_prepare',
    description: 'Prepare an AI request by classifying intent, suggesting a model from the DSH registry, and returning prompt/retrieval guidance. Advisory only: does not send a request or switch models.',
    parameters: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'The user question or task to prepare.' },
        mode: { type: 'string', enum: ['balanced', 'precision'], description: 'Balanced or precision guidance.' },
      },
      required: ['question'],
      additionalProperties: false,
    },
    output: OBJECT_OUTPUT,
    async execute(args = {}) {
      const question = safeText(args.question, 6000).trim();
      if (!question) throw new Error('QUESTION_REQUIRED');
      const intent = classifyIntent(question);
      counters.prepared += 1;
      counters.byIntent[intent] = (counters.byIntent[intent] || 0) + 1;
      const inventory = await readModelInventory(ctx);
      const route = recommendModel(intent, inventory.providers);
      const precision = args.mode === 'precision';
      const retrieval = ['research', 'current_info'].includes(intent);
      return {
        intent,
        mode: precision ? 'precision' : 'balanced',
        route,
        requestGuidance: {
          temperatureHint: precision || ['math', 'coding'].includes(intent) ? 0.2 : 0.5,
          requireExplicitAssumptions: true,
          showUncertainty: true,
          verifyCalculationsAndCode: ['math', 'coding'].includes(intent),
          currentInformationNeedsFreshSources: intent === 'current_info',
        },
        retrievalPlan: retrieval ? {
          recommended: true,
          query: question,
          strategy: ['keyword search', 'semantic/vector search', 'reranking', 'source deduplication'],
          note: 'This is a retrieval plan only. A configured search/RAG backend is required to fetch documents.',
        } : { recommended: false, note: 'No retrieval requirement was inferred; use retrieval if the task depends on external evidence.' },
        limitations: [
          'No chat-completion request was intercepted or modified.',
          'The suggested model was not selected automatically.',
          'Model suitability is inferred from names, not benchmark results.',
        ],
      };
    },
  });

  register(ctx, {
    name: 'ai_hitrate_verify',
    description: 'Run a heuristic quality pre-check on an AI answer: identify missing citations, unsupported certainty, and likely gaps. It cannot prove factual correctness.',
    parameters: {
      type: 'object',
      properties: {
        question: { type: 'string' },
        answer: { type: 'string' },
        sources_provided: { type: 'boolean' },
      },
      required: ['question', 'answer'],
      additionalProperties: false,
    },
    output: OBJECT_OUTPUT,
    async execute(args = {}) {
      const question = safeText(args.question, 6000).trim();
      const answer = safeText(args.answer, 12000).trim();
      if (!question || !answer) throw new Error('QUESTION_AND_ANSWER_REQUIRED');
      counters.verified += 1;
      const intent = classifyIntent(question);
      const findings = [];
      if (['research', 'current_info'].includes(intent) && args.sources_provided !== true) {
        findings.push({ level: 'warning', code: 'SOURCES_NOT_CONFIRMED', message: 'This task may require sources, but none were marked as provided.' });
      }
      if (/\b(always|never|guaranteed|100%|绝对|必然|完全正确|毫无疑问)\b/i.test(answer)) {
        findings.push({ level: 'warning', code: 'ABSOLUTE_CLAIM', message: 'Absolute wording detected. Check whether the claim has exceptions or evidence.' });
      }
      if (answer.length < 80) {
        findings.push({ level: 'info', code: 'VERY_SHORT_ANSWER', message: 'The answer is short; confirm it covers all parts of the question.' });
      }
      if (/\b(according to|source|citation|参考文献|来源|据.*报道)\b/i.test(answer) && args.sources_provided !== true) {
        findings.push({ level: 'warning', code: 'SOURCE_REFERENCE_UNVERIFIED', message: 'The answer refers to sources, but source availability was not confirmed.' });
      }
      if (!findings.length) findings.push({ level: 'info', code: 'NO_HEURISTIC_FLAGS', message: 'No configured heuristic warning was triggered. This is not a factuality guarantee.' });
      return {
        status: 'heuristic_precheck_complete',
        intent,
        findings,
        findingCount: findings.length,
        disclaimer: 'This check uses text heuristics only. It does not browse, fact-check claims, validate citations, or prove that the answer is correct.',
      };
    },
  });

  register(ctx, {
    name: 'ai_hitrate_models',
    description: 'List AI providers and models registered in this DSH instance. Does not expose credentials.',
    parameters: EMPTY_SCHEMA,
    output: OBJECT_OUTPUT,
    async execute() {
      counters.modelInventories += 1;
      return await readModelInventory(ctx);
    },
  });

  register(ctx, {
    name: 'ai_hitrate_metrics',
    description: 'Show local in-memory usage counters for Booster tools. Counts are not model accuracy or API success rates.',
    parameters: EMPTY_SCHEMA,
    output: OBJECT_OUTPUT,
    async execute() {
      return {
        ...counters,
        byIntent: { ...counters.byIntent },
        metricsNote: 'Counters reset when the DSH plugin process restarts. Tool usage is not equivalent to answer hit rate, factual accuracy, or API availability.',
      };
    },
  });

  register(ctx, {
    name: 'ai_hitrate_deep_task',
    description: 'Create a checkpointed execution plan for complex tasks, including software engineering, research and 3D modeling. Planning only; it does not execute the task or guarantee correctness.',
    parameters: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'The task description to decompose.' },
        domain: { type: 'string', enum: ['auto', 'general', '3d_modeling', 'software_engineering', 'research'], description: 'Optional task domain; auto-detect by default.' },
        mode: { type: 'string', enum: ['deep', 'precision'], description: 'Deep planning or precision-focused planning.' },
      },
      required: ['question'],
      additionalProperties: false,
    },
    output: OBJECT_OUTPUT,
    async execute(args = {}) {
      const question = safeText(args.question, 6000).trim();
      if (!question) throw new Error('QUESTION_REQUIRED');
      const domain = ['auto', 'general', '3d_modeling', 'software_engineering', 'research'].includes(args.domain) ? args.domain : 'auto';
      const mode = args.mode === 'precision' ? 'precision' : 'deep';
      return buildDeepTaskPlan(question, domain, mode);
    },
  });
}
