import { Can } from '@nestjs/authorization';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccessPolicy } from '../auth/policies/access.policy.js';
import { positiveIntParamSchema } from '../common/schemas/pagination.schema.js';
import {
  createPositionSchema,
  type CreatePositionInput,
  updatePositionSchema,
  type UpdatePositionInput,
} from './positions.schemas.js';
import { PositionsService } from './positions.service.js';

@ApiTags('Positions')
@ApiBearerAuth()
@Controller('positions')
export class PositionsController {
  constructor(private readonly positionsService: PositionsService) {}

  @Get()
  @Can.Anyone()
  findAll() {
    return this.positionsService.findAll();
  }

  @Get(':id')
  @Can.Anyone()
  findOne(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.positionsService.findOne(id);
  }

  @Post()
  @Can(AccessPolicy, 'manageHr')
  create(@Body({ schema: createPositionSchema }) body: CreatePositionInput) {
    return this.positionsService.create(body);
  }

  @Patch(':id')
  @Can(AccessPolicy, 'manageHr')
  update(
    @Param('id', { schema: positiveIntParamSchema }) id: number,
    @Body({ schema: updatePositionSchema }) body: UpdatePositionInput,
  ) {
    return this.positionsService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(AccessPolicy, 'manageHr')
  remove(@Param('id', { schema: positiveIntParamSchema }) id: number) {
    return this.positionsService.remove(id);
  }
}
