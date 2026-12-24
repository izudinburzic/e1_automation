import { readFileSync, writeFileSync } from 'node:fs';
import { type Reporter, type TestCase, type TestError, type TestResult, type TestStep } from '@playwright/test/reporter';
import { env } from '../utils/env';
import { containsSensitive, redact } from '../utils/redact';

interface MutableText {
  title?: string;
}

interface MutableAttachment {
  contentType: string;
  path?: string;
  body?: Buffer;
}

const TEXT_CONTENT_TYPE = /^(text\/|application\/(json|xml))/;

/**
 * Removes sensitive values (account emails, passwords, REDACT_VALUES) from test results before any
 * other reporter sees them. Must be the first reporter in the config: Playwright hands the same
 * result objects to every reporter in order, so HTML, JUnit and Allure receive the cleaned data.
 * Active only when PUBLIC_REPORT is set. Screenshots are masked separately by the page fixture.
 */
export default class RedactionReporter implements Reporter {
  private readonly values = env.publicReport ? env.sensitiveValues : [];

  /** Redacts a step title as soon as the step starts, before reporters record it. */
  onStepBegin(_test: TestCase, _result: TestResult, step: TestStep): void {
    this.redactStep(step);
  }

  /** Redacts a finished step's title and error. */
  onStepEnd(_test: TestCase, _result: TestResult, step: TestStep): void {
    this.redactStep(step);
  }

  /** Redacts errors, console output and text attachments of a finished test. */
  onTestEnd(_test: TestCase, result: TestResult): void {
    if (this.values.length === 0) return;
    result.errors.forEach((error) => {
      this.redactError(error);
    });
    if (result.error) this.redactError(result.error);
    this.redactOutput(result.stdout);
    this.redactOutput(result.stderr);
    result.attachments.forEach((attachment) => {
      this.redactAttachment(attachment);
    });
    result.steps.forEach((step) => {
      this.redactStepTree(step);
    });
  }

  /** Reporter output is not printed by this reporter. */
  printsToStdio(): boolean {
    return false;
  }

  private redactText(text: string): string {
    return redact(text, this.values);
  }

  private redactStep(step: TestStep): void {
    if (this.values.length === 0) return;
    (step as MutableText).title = this.redactText(step.title);
    if (step.error) this.redactError(step.error);
  }

  private redactStepTree(step: TestStep): void {
    this.redactStep(step);
    step.steps.forEach((child) => {
      this.redactStepTree(child);
    });
  }

  private redactError(error: TestError): void {
    if (error.message !== undefined) error.message = this.redactText(error.message);
    if (error.stack !== undefined) error.stack = this.redactText(error.stack);
    if (error.value !== undefined) error.value = this.redactText(error.value);
    if (error.snippet !== undefined) error.snippet = this.redactText(error.snippet);
  }

  private redactOutput(chunks: (string | Buffer)[]): void {
    chunks.forEach((chunk, index) => {
      const text = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      if (containsSensitive(text, this.values)) chunks[index] = this.redactText(text);
    });
  }

  private redactAttachment(attachment: MutableAttachment): void {
    if (!TEXT_CONTENT_TYPE.test(attachment.contentType)) return;
    if (attachment.body) {
      const text = attachment.body.toString('utf8');
      if (containsSensitive(text, this.values)) attachment.body = Buffer.from(this.redactText(text), 'utf8');
    }
    if (attachment.path) {
      const text = readFileSync(attachment.path, 'utf8');
      if (containsSensitive(text, this.values)) writeFileSync(attachment.path, this.redactText(text), 'utf8');
    }
  }
}
