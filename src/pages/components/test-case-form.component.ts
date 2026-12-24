import { type Locator, type Page } from '@playwright/test';
import { type TestCase } from '../../data/factories/test-case.factory';
import { FormFieldComponent } from './form-field.component';
import { SwitchComponent } from './switch.component';

/**
 * Test case form shared by the New Test Case and Edit Test Case pages.
 */
export class TestCaseFormComponent {
  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly expectedResultInput: Locator;
  readonly stepInputs: Locator;
  readonly addTestStepButton: Locator;
  readonly automated: SwitchComponent;
  readonly submitButton: Locator;

  readonly titleError: Locator;
  readonly descriptionError: Locator;
  readonly expectedResultError: Locator;
  readonly testStepsError: Locator;
  readonly testStepsField: Locator;

  constructor(private readonly page: Page) {
    this.titleInput = page.getByPlaceholder('Title', { exact: true });
    this.descriptionInput = page.getByPlaceholder('Description', { exact: true });
    this.expectedResultInput = page.getByPlaceholder('Expected Result', { exact: true });
    this.stepInputs = page.getByPlaceholder('Test step', { exact: true });
    this.addTestStepButton = page.getByText('Add Test Step', { exact: true });
    this.automated = new SwitchComponent(page, 'Automated');
    this.submitButton = page.getByRole('button', { name: 'Submit', exact: true });

    this.titleError = new FormFieldComponent(page, this.titleInput).validationMessage;
    this.descriptionError = new FormFieldComponent(page, this.descriptionInput).validationMessage;
    this.expectedResultError = new FormFieldComponent(page, this.expectedResultInput).validationMessage;
    const stepsField = new FormFieldComponent(page, this.stepInputs);
    this.testStepsError = stepsField.validationMessage;
    this.testStepsField = stepsField.container;
  }

  /** Returns the step input at a zero-based position. */
  stepInput(index: number): Locator {
    // LOCATOR-FALLBACK: step inputs share one placeholder; the app names them by position ("step-0", "step-1", ...)
    return this.page.locator(`input[name="step-${index}"]`);
  }

  /** Fills the provided fields, adding step rows as needed. Omitted fields are left untouched. */
  async fill(data: Partial<TestCase>): Promise<void> {
    if (data.title !== undefined) await this.titleInput.fill(data.title);
    if (data.description !== undefined) await this.descriptionInput.fill(data.description);
    if (data.expectedResult !== undefined) await this.expectedResultInput.fill(data.expectedResult);
    if (data.steps !== undefined) {
      for (const [index, step] of data.steps.entries()) {
        if ((await this.stepInputs.count()) <= index) {
          await this.addTestStepButton.click();
        }
        await this.stepInput(index).fill(step);
      }
    }
    if (data.automated !== undefined) await this.automated.set(data.automated);
  }

  /** Clicks Submit. */
  async submit(): Promise<void> {
    await this.submitButton.click();
  }
}
