import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOpenAiCompatibleResearchProvider } from './llm-provider.ts';
import { resolveResearchModelConfig } from './config-research-model.ts';
import { DEFAULT_PATH_LEARNING_PREFERENCES } from './path-learning-preferences.ts';

const plan = {
  stages: [
    {
      title: 'Foundations',
      learningObjective: 'Understand the basics',
      reason: 'Build prerequisites',
      searchQuery: 'TypeScript basics',
    },
  ],
};

describe('research provider request compatibility', () => {
  for (const model of ['gpt-6-luna', 'gpt-6-luna-2026-09-22']) {
    it(`plans and selects with ${model} without unsupported temperature`, async (t) => {
      const selection = {
        stages: [
          {
            stageIndex: 0,
            videoIds: ['dQw4w9WgXcQ'],
            reasons: ['Introduces the foundations'],
          },
        ],
      };
      const requests: Record<string, unknown>[] = [];
      t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.equal(url, 'https://api.openai.com/v1/chat/completions');
        requests.push(JSON.parse(init.body));
        return Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify(
                  requests.length === 1 ? plan : selection
                ),
              },
            },
          ],
        });
      });
      const settings = resolveResearchModelConfig({
        RESEARCH_MODEL_NAME: model,
      });
      const provider = createOpenAiCompatibleResearchProvider({
        provider: settings.modelProvider,
        model: settings.modelName,
        apiKey: 'test-key',
        baseUrl: settings.modelBaseUrl,
      });
      const input = {
        goal: 'Learn TypeScript',
        background: null,
        preferences: DEFAULT_PATH_LEARNING_PREFERENCES,
        timeoutMs: 1000,
      };
      const planned = await provider.planStages({ ...input, maxStages: 5 });
      assert.equal(planned.ok, true);
      if (!planned.ok) assert.fail('Planning failed');
      assert.deepEqual(planned.data, plan);

      const selected = await provider.selectVideos({
        ...input,
        plan: planned.data,
        candidatesByStage: new Map([
          [
            0,
            [
              {
                youtubeVideoId: 'dQw4w9WgXcQ',
                title: 'TypeScript basics',
                channelTitle: 'Example channel',
                durationSeconds: 600,
              },
            ],
          ],
        ]),
        maxVideosPerStage: 2,
      });
      assert.equal(selected.ok, true);
      if (!selected.ok) assert.fail('Selection failed');
      assert.deepEqual(selected.data, selection);
      assert.equal(requests.length, 2);
      for (const request of requests) {
        assert.equal(request.model, model);
        assert.equal(Object.hasOwn(request, 'temperature'), false);
        assert.deepEqual(request.response_format, { type: 'json_object' });
      }
    });
  }

  it('preserves temperature for an explicit legacy model override', async (t) => {
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
      const request = JSON.parse(init.body);
      assert.equal(request.model, 'gpt-4o-mini');
      assert.equal(request.temperature, 0.2);
      return Response.json({
        choices: [{ message: { content: JSON.stringify(plan) } }],
      });
    });
    const provider = createOpenAiCompatibleResearchProvider({
      provider: 'openai',
      model: 'gpt-4o-mini',
      apiKey: 'test-key',
      baseUrl: 'https://api.openai.com/v1',
    });
    const result = await provider.planStages({
      goal: 'Learn TypeScript',
      background: null,
      preferences: DEFAULT_PATH_LEARNING_PREFERENCES,
      maxStages: 5,
      timeoutMs: 1000,
    });
    assert.equal(result.ok, true);
  });
});
