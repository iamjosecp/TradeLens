package com.tradelens.product.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "A product entry in the TradeLens trade classification catalog.")
public record ProductDto(
        @Schema(
                description = "Product classification code, such as a Harmonized System (HS) code, "
                        + "represented as text to preserve leading zeros.",
                example = "090111")
        String id,
        @Schema(description = "Display name of the product.", example = "Coffee Beans")
        String name,
        @Schema(
                description = "Description of the goods covered by the code.",
                example = "Unroasted coffee beans with caffeine.")
        String description
) {
}
