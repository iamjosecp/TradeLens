import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { EChartsCoreOption } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EChartsCanvas } from './echarts-canvas';

const { chartMock, initMock } = vi.hoisted(() => {
  const chartMock = {
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
  };
  return { chartMock, initMock: vi.fn(() => chartMock) };
});

vi.mock('echarts/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('echarts/core')>();
  return { ...original, init: initMock, use: vi.fn() };
});

describe('EChartsCanvas', () => {
  let fixture: ComponentFixture<EChartsCanvas>;

  beforeEach(async () => {
    vi.clearAllMocks();
    initMock.mockReturnValue(chartMock);
    await TestBed.configureTestingModule({ imports: [EChartsCanvas] }).compileComponents();
    fixture = TestBed.createComponent(EChartsCanvas);
    fixture.componentRef.setInput('ariaLabel', 'Trade over time');
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('creates an accessible canvas and applies its typed option object', () => {
    const options: EChartsCoreOption = { series: [{ type: 'line', data: [1, 2] }] };
    fixture.componentRef.setInput('options', options);
    fixture.detectChanges();

    expect(initMock).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Trade over time',
    );
    expect(chartMock.setOption).toHaveBeenCalledWith(options, true);
  });

  it('disposes the chart when the component is destroyed', () => {
    fixture.destroy();
    expect(chartMock.dispose).toHaveBeenCalledOnce();
  });
});
