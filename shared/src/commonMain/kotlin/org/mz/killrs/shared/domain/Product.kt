package org.mz.killrs.shared.domain

import androidx.compose.ui.graphics.Color
import kotlinx.serialization.Serializable
import org.mz.killrs.shared.CategoryGreen
import org.mz.killrs.shared.CategoryRed
import kotlin.time.Clock
import kotlin.time.ExperimentalTime

@Serializable
data class Product @OptIn(ExperimentalTime::class) constructor(
    val id: String,
    val title: String,
    val createdAt: Long = Clock.System.now().toEpochMilliseconds(),
    val description: String,
    val price: Double,
    val thumbnail: String,
    val category: String,
    val strains: List<String>? = null,
    val amountOfSeeds: String? = null,
    val isPopular: Boolean = false,
    val isNew: Boolean = false,
    val isDiscounted: Boolean = false,
    val stockQuantity: Int = 0,
    val isPublished: Boolean = false,
    val catalogStatus: String = "INQUIRY_ONLY"
)

enum class ProductCategory(
    val title: String,
    val color: Color
){
    Indica(
        title = "Indica",
        color = CategoryGreen
    ),
    Sativa(
        title = "Sativa",
        color = CategoryRed
    ),
    Hybrid(
        title = "Hybrid",
        color = Color.Yellow
    ),

}
enum class CatalogStatus(val label: String) {
    DRAFT("Draft"), INQUIRY_ONLY("Inquiry only"), AVAILABLE("Available"), PAUSED("Paused")
}
val Product.effectiveCatalogStatus: CatalogStatus get() = if (!isPublished) CatalogStatus.DRAFT
    else CatalogStatus.entries.firstOrNull { it.name == catalogStatus } ?: CatalogStatus.INQUIRY_ONLY
val Product.canAddToCart: Boolean get() = isPublished && catalogStatus == CatalogStatus.AVAILABLE.name && stockQuantity > 0
val Product.catalogNotice: String get() = when (effectiveCatalogStatus) {
    CatalogStatus.DRAFT -> "This product is not published."
    CatalogStatus.INQUIRY_ONLY -> "Inquiry only — contact the business for details."
    CatalogStatus.PAUSED -> "This product is currently paused."
    CatalogStatus.AVAILABLE -> if (stockQuantity > 0) "Available in catalog. Online checkout remains disabled." else "Currently out of stock."
}
val Product.isCatalogVisible: Boolean get() = isPublished

fun Product.inventoryValidationError(): String? = when {
    catalogStatus !in CatalogStatus.entries.map { it.name } -> "Choose a valid catalog status."
    isPublished && catalogStatus == "DRAFT" -> "Draft products cannot be published."
    title.length > 200 -> "Keep the product title within 200 characters."
    title.isBlank() -> "Enter a product title."
    stockQuantity < 0 || stockQuantity > 1_000_000_000 -> "Stock must be a whole number of packs, zero or greater."
    !price.isFinite() || price < 0 || price > 100_000 -> "Enter a valid non-negative price."
    isPublished && !thumbnail.startsWith("https://") -> "Use an HTTPS photo URL before publishing."
    isPublished && (description.isBlank() || price <= 0 || thumbnail.isBlank() || category !in ProductCategory.entries.map { it.name } || (amountOfSeeds?.toIntOrNull() ?: 0) <= 0) ->
        "Publishing requires a description, positive price, photo, category, and seeds per pack."
    else -> null
}