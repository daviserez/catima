require "test_helper"

class CatalogAdmin::ItemMultipleReferenceTest < ActionDispatch::IntegrationTest
  include ItemReferenceHelper

  setup { use_javascript_capybara_driver }

  test "searches without filter" do
    log_in_as("one-admin@example.com", "password")

    author = items(:one_author_stephen_king)
    visit("/one/en/admin/authors/#{author.to_param}/edit")

    within(".availableReferences", :wait => 30) do
      find("input", :wait => 30).set("king")
    end

    within(".availableReferences") do
      # Available reference which correspond to the current fulltext search
      assert(page.has_text?("King"))
      # Available reference which doesn't correspond to the current fulltext search
      assert(page.has_no_text?("Old"))
    end

    within(".selectedReferences") do
      # Already selected reference which shouldn't be impacted by the current fulltext search
      assert(page.has_text?("Young"))
    end
  end

  test "paginates without filter" do
    insert_references

    log_in_as("one-admin@example.com", "password")

    author = items(:one_author_stephen_king)
    visit("/one/en/admin/authors/#{author.to_param}/edit")

    within(".availableReferences", :wait => 30) do
      find("input").set("26")
    end

    assert(find("#item_one_author_other_collaborators_uuid_json-editor").has_text?("Author 26", :count => 1))
    refute(find("#item_one_author_other_collaborators_uuid_json-editor").has_text?("Old"))
  end

  test "displays the existing values without pagination" do
    log_in_as("one-admin@example.com", "password")

    author = items(:one_author_stephen_king)
    visit("/one/en/admin/authors/#{author.to_param}/edit")

    within(".selectedReferences div.item", :wait => 30, :match => :first) do
      assert(page.has_text?("Young apprentice"))
    end
  end

  test "moves items with the arrows without submitting the form" do
    log_in_as("one-admin@example.com", "password")

    author = items(:one_author_stephen_king)
    visit("/one/en/admin/authors/#{author.to_param}/edit")

    editor = "#item_one_author_other_collaborators_uuid_json-editor"
    # Submitting the form would load a new page, without this flag
    page.execute_script("window.notSubmitted = true")

    add_multiple_reference(editor, "Very Old")
    find("#{editor} .referenceControls .btn-success").click
    within("#{editor} .selectedReferences") do
      assert(page.has_text?("Very Old"))
    end

    find("#{editor} .selectedReferences div.item", :text => "Young apprentice").click
    find("#{editor} .referenceControls .btn-danger").click
    within("#{editor} .availableReferences") do
      assert(page.has_text?("Young apprentice"))
    end
    within("#{editor} .selectedReferences") do
      assert(page.has_no_text?("Young apprentice"))
    end

    assert(page.evaluate_script("window.notSubmitted"))

    click_on("Save Author")
    assert(page.has_no_css?(editor))
    assert_equal(
      [items(:one_author_very_old).id.to_s],
      author.reload.data["one_author_other_collaborators_uuid"]
    )
  end

  test "submits the form with the enter key instead of using the arrows" do
    log_in_as("one-admin@example.com", "password")

    author = items(:one_author_stephen_king)
    visit("/one/en/admin/authors/#{author.to_param}/edit")

    editor = "#item_one_author_other_collaborators_uuid_json-editor"
    # Highlighting an item enables the arrows
    add_multiple_reference(editor, "Very Old")
    find("#item_one_author_email_uuid").send_keys(:enter)

    assert(page.has_no_css?(editor))
    assert_equal(
      [items(:one_author_apprentice).id.to_s],
      author.reload.data["one_author_other_collaborators_uuid"]
    )
  end

  private

  def insert_references
    author = Item.where("search_data_en LIKE '%Old%'").first
    30.times do |i|
      author = author.dup
      author.uuid = i
      author.data['one_author_name_uuid'] = "Author #{i}"
      author.search_data_en = "Author #{i}"
      author.save!
    end
  end
end
