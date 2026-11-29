import { Controller, Get, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SearchService } from './search.service';

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /** ავტორიზებული მომხმარებლისთვის — ყოველ ასოზე არ იძახება, ველი ელოდება. */
  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'ძებნა საიტზე: გზამკვლევები, მედიკამენტები, ვიდეოები' })
  search(@Query('q') q?: string) {
    return this.searchService.search(q ?? '');
  }
}
