import { expect, expect_no_hydration_errors, test } from "../support/test";
import {
  CONTENT_CONFIG,
  type ContentKind,
  register_content_page_tests,
} from "../support/content-scenarios";

register_content_page_tests("gallery" as ContentKind);
