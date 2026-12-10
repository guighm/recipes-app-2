import { validateSync } from 'class-validator';
import { CreateIngredientDto } from '../ingredients/dto/create-ingredient.dto.js';
import { CreateStepDto } from '../steps/dto/create-step.dto.js';
import { CreateRecipeDto } from './dto/create-recipe.dto.js';

const validRecipe = {
  title: 'Torta de limão',
  description: 'Receita simples.',
  preparationTime: 45,
  servings: 8,
  difficulty: 'Easy',
  imageUrl: 'https://example.com/recipe.jpg',
};

describe('Recipe DTO validation', () => {
  describe('CreateRecipeDto', () => {
    it.each([
      ['empty', ''],
      ['missing', undefined],
    ])('requires a title when it is %s', (_case, title) => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        title,
      });
      const errors = validateSync(dto);

      expect(errors.some((error) => error.property === 'title')).toBe(true);
    });

    it.each([0, -5, 12.5])('rejects preparation time %s', (preparationTime) => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        preparationTime,
      });

      expect(
        validateSync(dto).some((error) => error.property === 'preparationTime'),
      ).toBe(true);
    });

    it('accepts a title with 255 characters', () => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        title: 'a'.repeat(255),
      });

      expect(validateSync(dto)).toHaveLength(0);
    });

    it('rejects a title with 256 characters', () => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        title: 'a'.repeat(256),
      });
      const titleError = validateSync(dto).find(
        (error) => error.property === 'title',
      );

      expect(titleError?.constraints).toHaveProperty('maxLength');
    });

    it('accepts a description with 2000 characters', () => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        description: 'a'.repeat(2000),
      });

      expect(validateSync(dto)).toHaveLength(0);
    });

    it('rejects a description with 2001 characters', () => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        description: 'a'.repeat(2001),
      });
      const descriptionError = validateSync(dto).find(
        (error) => error.property === 'description',
      );

      expect(descriptionError?.constraints).toHaveProperty('maxLength');
    });

    it('accepts the minimum preparation time and servings', () => {
      const dto = Object.assign(new CreateRecipeDto(), {
        ...validRecipe,
        preparationTime: 1,
        servings: 1,
      });

      expect(validateSync(dto)).toHaveLength(0);
    });
  });

  describe('CreateIngredientDto', () => {
    it.each(['name', 'quantity'] as const)('requires %s', (field) => {
      const dto = Object.assign(new CreateIngredientDto(), {
        recipeId: 1,
        name: 'Flour',
        quantity: '2 cups',
        [field]: '',
      });

      expect(validateSync(dto).some((error) => error.property === field)).toBe(
        true,
      );
    });
  });

  describe('CreateStepDto', () => {
    it('requires a description', () => {
      const dto = Object.assign(new CreateStepDto(), {
        recipeId: 1,
        stepNumber: 1,
        description: '',
      });

      expect(
        validateSync(dto).some((error) => error.property === 'description'),
      ).toBe(true);
    });

    it.each([0, -1])('rejects step number %s', (stepNumber) => {
      const dto = Object.assign(new CreateStepDto(), {
        recipeId: 1,
        stepNumber,
        description: 'Mix everything.',
      });

      expect(
        validateSync(dto).some((error) => error.property === 'stepNumber'),
      ).toBe(true);
    });

    it('accepts step number 1', () => {
      const dto = Object.assign(new CreateStepDto(), {
        recipeId: 1,
        stepNumber: 1,
        description: 'Mix everything.',
      });

      expect(validateSync(dto)).toHaveLength(0);
    });
  });
});
